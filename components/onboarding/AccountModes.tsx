"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ActivationGuard } from "@/lib/activationGuard";
import { accountMessage } from "@/lib/accountPresentation";
import { useAuth } from "@/hooks/useAuth";
import { authGeneration } from "@/lib/authLifecycle";
import { cmGet } from "@/lib/cmClient";
import {
  validAccountProfile,
  type AccountProfile,
} from "@/lib/accountSettings";
import { AccountSettings } from "./AccountSettings";
import Image from "next/image";
import { avatarForHandle } from "@/lib/avatars";
import { DialogFrame } from "../chat/DialogFrame";
import "./you.css";
import {
  getOnboardingStatus,
  resolveDatingStepRoute,
  startMode,
  verifyAvailableAccount,
  type OnboardingStatus,
} from "@/lib/onboarding";
export function AccountModes({
  mode,
  initialSubject,
}: {
  mode: "dating" | "friends";
  initialSubject: string;
}) {
  const router = useRouter(),
    { logout } = useAuth();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const mounted = useRef(false);

  const [status, setStatus] = useState<OnboardingStatus | null>(null),
    [account, setAccount] = useState<AccountProfile | null>(null),
    [subject, setSubject] = useState<string | null>(initialSubject),
    [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(0);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [action] = useState(() => new ActivationGuard(setBusy));
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      action.invalidate(false);
    };
  }, [action]);
  const refresh = useCallback(
    async (current: () => boolean) => {
      try {
        const [s, me] = await Promise.all([
          getOnboardingStatus(),
          cmGet<AccountProfile>("users/me"),
        ]);
        if (!current()) return;
        if (
          s.error ||
          !s.data ||
          !s.subject ||
          !validAccountProfile(me) ||
          me.id !== s.subject ||
          s.subject !== initialSubject
        )
          throw new Error(s.error ?? "Could not verify your account.");
        if (
          (mode === "friends" && !s.data.friends.completed) ||
          (mode === "dating" && s.data.onboardingStatus !== "completed")
        )
          throw new Error(
            "Your mode is not complete. Refresh or resume onboarding.",
          );
        setStatus(s.data);
        setSubject(s.subject);
        setAccount(me);
        setError(null);
        if (["active", "paused"].includes(me.status))
          window.dispatchEvent(
            new CustomEvent("cm-account-session-restored", {
              detail: { subject: s.subject, generation: authGeneration() },
            }),
          );
      } catch (e) {
        if (current()) {
          setAccount(null);
          setStatus(null);
          setError(
            e instanceof Error ? e.message : "Could not load your account.",
          );
        }
      }
    },
    [initialSubject, mode],
  );
  useEffect(() => {
    let active = true;
    const gen = authGeneration();
    void Promise.resolve().then(() =>
      refresh(() => active && gen === authGeneration()),
    );
    return () => {
      active = false;
    };
  }, [refresh, version]);
  async function activate() {
    if (busy || settingsBusy || !subject) return;
    setError(null);
    const gen = authGeneration();
    const ticket = action.begin();
    const current = () =>
      mounted.current && action.current(ticket) && gen === authGeneration();
    const unavailable = await verifyAvailableAccount(subject);
    if (!current()) return;
    if (unavailable) {
      setAccount(null);
      setStatus(null);
      setError(unavailable);
      setBusy(false);
      return;
    }
    const s = await getOnboardingStatus();
    if (!current()) return;
    if (s.error || !s.data || s.subject !== subject) {
      setAccount(null);
      setStatus(null);
      setError(s.error ?? "Your session changed. Please try again.");
      setBusy(false);
      return;
    }
    if (
      (mode === "friends" && !s.data.friends.completed) ||
      (mode === "dating" && s.data.onboardingStatus !== "completed")
    ) {
      setAccount(null);
      setStatus(null);
      setError(
        "Your mode is no longer complete. Refresh or resume onboarding.",
      );
      setBusy(false);
      return;
    }
    const target = mode === "friends" ? "dating" : "friends";
    if (
      (target === "dating" && s.data.onboardingStatus === "completed") ||
      (target === "friends" && s.data.friends.completed)
    ) {
      router.push(target === "dating" ? "/matches" : "/friends");
      return;
    }
    const alreadyStarted =
      target === "dating" ? s.data.dating.started : s.data.friends.started;
    const started = alreadyStarted
      ? { error: null }
      : await startMode(subject, target);
    if (!current()) return;
    if (started.error) {
      setError(started.error);
      setBusy(false);
      return;
    }
    router.push(
      target === "dating"
        ? resolveDatingStepRoute(s.data)
        : "/onboarding/friends/questions",
    );
  }
  const restricted =
    account && ["suspended", "deleted"].includes(account.status);
  const name =
    account?.displayHandle
      ?.split("-")
      .filter((part) => part && !/^\d+$/.test(part))
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join(" ") || "Someone new";
  const signOut = (
    <button
      className="you-pill"
      disabled={settingsBusy}
      onClick={() => setSignOutOpen(true)}
    >
      Sign out
    </button>
  );
  const dating = status?.onboardingStatus === "completed";
  const friends = Boolean(status?.friends.completed);
  const profileNotice =
    account && accountMessage({ ...account, waitlisted: false }, dating);
  const other = dating ? "Friends" : "Dating";
  const activation = (!dating || !friends) && (
    <section className="you-section">
      <h2>{other}</h2>
      <h3>{dating ? "Looking for friends too?" : "Try Dating too?"}</h3>
      <p className="my-3">
        {dating
          ? "Answer a few quick questions and start matching for friends as well."
          : "Answer a few basics and start matching for dating as well."}
      </p>
      <button
        className="rounded-full bg-(--accent) px-5 py-2 text-(--accent-text)"
        disabled={busy || settingsBusy}
        onClick={activate}
      >
        Activate {other} Profile
      </button>
    </section>
  );
  return (
    <main aria-label="You" className="you-page h-full w-full overflow-y-auto">
      <div className="mx-auto max-w-xl px-6 pt-7 pb-12">
        {error && <p role="alert">{error}</p>}
        {!account && !error && <p role="status">Loading your account…</p>}
        {account && (
          <header className="mb-2 flex flex-col items-center gap-4 text-center">
            <Image
              src={avatarForHandle(account.displayHandle)}
              width={96}
              height={96}
              alt=""
              className="rounded-full"
            />
            <h1 className="text-[34px] leading-10 tracking-[-1px] [font-family:var(--font-lz-heading)]">
              {name}
            </h1>
          </header>
        )}
        {account && status && !restricted && (
          <>
            {profileNotice && account.pausedReason !== "inactivity_flags" && (
              <p>{profileNotice}</p>
            )}
            <AccountSettings
              account={account}
              datingComplete={dating}
              friends={friends}
              origin={mode}
              activation={activation}
              signOut={signOut}
              busy={busy || settingsBusy}
              onBusyChange={setSettingsBusy}
              onSaved={(next) => {
                setAccount(next);
                window.dispatchEvent(new Event("cm-account-updated"));
              }}
            />
          </>
        )}
        {(error || restricted) && (
          <div className="mt-6 space-y-4">
            {restricted && (
              <p>
                Your account is unavailable. Refresh your status or sign out.
              </p>
            )}
            <button
              className="you-pill"
              disabled={settingsBusy}
              onClick={() => {
                action.invalidate();
                setStatus(null);
                setAccount(null);
                setError(null);
                setVersion((v) => v + 1);
              }}
            >
              Refresh status
            </button>
            {signOut}
          </div>
        )}
        {signOutOpen && (
          <DialogFrame title="Sign out?" onClose={() => setSignOutOpen(false)}>
            <p>Your matches and chats will be right here when you come back.</p>
            <button
              className="you-pill mt-5"
              onClick={async () => {
                action.invalidate();
                await logout();
                if (mounted.current) router.replace("/login");
              }}
            >
              Sign out
            </button>
          </DialogFrame>
        )}
      </div>
    </main>
  );
}
