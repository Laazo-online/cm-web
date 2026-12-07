"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ActivationGuard } from "@/lib/activationGuard";
import { accountMessage } from "@/lib/accountPresentation";
import { useAuth } from "@/hooks/useAuth";
import { useAccountGeneration } from "@/hooks/useAccountGeneration";
import { authGeneration } from "@/lib/authLifecycle";
import { cmGet } from "@/lib/cmClient";
import {
  deleteOwnAccount,
  validAccountProfile,
  type AccountProfile,
} from "@/lib/accountSettings";
import {
  clearYouCache,
  getCachedYouProfile,
  loadYouProfile,
  subscribeYouCache,
  updateCachedYouAccount,
  YouAccessError,
} from "@/lib/youCache";
import { AccountSettings } from "./AccountSettings";
import Image from "next/image";
import { avatarForHandle } from "@/lib/avatars";
import { YouConfirmSheet } from "./YouSheet";
import "./you.css";
import {
  getOnboardingStatus,
  resolveDatingStepRoute,
  startMode,
  verifyAvailableAccount,
} from "@/lib/onboarding";
import type { OnboardingStatus } from "@/lib/onboarding";

function hasMode(status: OnboardingStatus, mode: "dating" | "friends") {
  return mode === "friends" ? status.friends.completed : status.onboardingStatus === "completed";
}

async function readProfile(subject: string) {
  const [s, account] = await Promise.all([
    getOnboardingStatus(),
    cmGet<AccountProfile>("users/me"),
  ]);
  if (s.error || !s.data) {
    throw Object.assign(new Error(s.error ?? "Could not verify your account."), {
      status: s.status,
    });
  }
  if (!validAccountProfile(account) || account.id !== subject || s.subject !== subject)
    throw new YouAccessError("Could not verify your account.");
  if (account.status === "suspended" || account.status === "deleted")
    throw new YouAccessError("Your account is unavailable. Refresh your status or sign out.");
  return { status: s.data, account };
}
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

  const generation = useAccountGeneration(initialSubject);
  const profile = useSyncExternalStore(
    subscribeYouCache,
    () => getCachedYouProfile(initialSubject, generation),
    () => null,
  );
  const account = profile?.account;
  const status = profile?.status;
  const modeComplete = status && hasMode(status, mode);
  const [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(0);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteRunning = useRef(false);
  async function removeProfile() {
    if (deleteRunning.current) return;
    deleteRunning.current = true;
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteOwnAccount(initialSubject);
      if (!mounted.current || (result.generation !== null && result.generation !== authGeneration())) return;
      if (result.error) {
        setDeleteError(result.error);
        return;
      }
      await logout();
      if (mounted.current && result.generation !== null && authGeneration() === result.generation + 1)
        router.replace("/login");
    } finally {
      deleteRunning.current = false;
      if (mounted.current) setDeleting(false);
    }
  }
  const [action] = useState(() => new ActivationGuard(setBusy));
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      action.invalidate(false);
    };
  }, [action]);
  const refresh = useCallback(
    async (current: () => boolean, force: boolean) => {
      try {
        if (!current()) return;
        const cached = getCachedYouProfile(initialSubject, generation);
        const result = await loadYouProfile(
          initialSubject,
          generation,
          () => readProfile(initialSubject),
          force || Boolean(cached && !hasMode(cached.status, mode)),
        );
        if (!current() || !result) return;
        if (!hasMode(result.status, mode))
          throw new Error(
            "Your mode is not complete. Refresh or resume onboarding.",
          );
        setError(null);
        window.dispatchEvent(
          new CustomEvent("cm-account-session-restored", {
            detail: { subject: initialSubject, generation },
          }),
        );
      } catch (e) {
        if (current()) {
          setError(
            e instanceof Error ? e.message : "Could not load your account.",
          );
        }
      }
    },
    [generation, initialSubject, mode],
  );
  useEffect(() => {
    let active = true;
    const current = () => active && generation === authGeneration();
    const visible = () => {
      if (document.visibilityState === "visible") void refresh(current, false);
    };
    const catchUp = window.setInterval(() => {
      if (navigator.onLine) visible();
    }, 60_000);
    void Promise.resolve().then(() => refresh(current, version > 0));
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      active = false;
      window.clearInterval(catchUp);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [generation, refresh, version]);
  async function activate() {
    if (busy || settingsBusy || !modeComplete) return;
    const subject = initialSubject;
    setError(null);
    const gen = authGeneration();
    const ticket = action.begin();
    const current = () =>
      mounted.current && action.current(ticket) && gen === authGeneration();
    const unavailable = await verifyAvailableAccount(subject);
    if (!current()) return;
    if (unavailable) {
      clearYouCache();
      setError(unavailable);
      setBusy(false);
      return;
    }
    const s = await getOnboardingStatus();
    if (!current()) return;
    if (s.error || !s.data || s.subject !== subject) {
      clearYouCache();
      setError(s.error ?? "Your session changed. Please try again.");
      setBusy(false);
      return;
    }
    if (
      (mode === "friends" && !s.data.friends.completed) ||
      (mode === "dating" && s.data.onboardingStatus !== "completed")
    ) {
      clearYouCache();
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
      (target === "dating" ? resolveDatingStepRoute(s.data) : "/onboarding/friends/questions") + "?fromYou=1",
    );
  }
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
        {account && modeComplete && (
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
              onDelete={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              busy={busy || settingsBusy}
              onBusyChange={setSettingsBusy}
              onSaved={(next) => {
                updateCachedYouAccount(next, generation);
                window.dispatchEvent(new Event("cm-account-updated"));
              }}
            />
          </>
        )}
        {error && (
          <div className="mt-6 space-y-4">
            <button
              className="you-pill"
              disabled={settingsBusy}
              onClick={() => {
                action.invalidate();
                setError(null);
                setVersion((v) => v + 1);
              }}
            >
              Refresh status
            </button>
            {signOut}
          </div>
        )}
        {deleteOpen && (
          <YouConfirmSheet
            title="Delete your profile?"
            body="This is the real thing - your account, matches, conversations and photos are permanently erased. Nobody gets notified, and nothing can be recovered."
            confirmLabel="Delete everything"
            destructive
            busy={deleting}
            onClose={() => setDeleteOpen(false)}
            onConfirm={removeProfile}
          >
            {deleteError && <p role="alert">{deleteError}</p>}
          </YouConfirmSheet>
        )}
        {signOutOpen && (
          <YouConfirmSheet
            title="Sign out?"
            body="Your matches and chats will be right here when you come back."
            confirmLabel="Sign out"
            onClose={() => setSignOutOpen(false)}
            onConfirm={async () => {
              setSignOutOpen(false);
              action.invalidate();
              await logout();
              if (mounted.current) router.replace("/login");
            }}
          />
        )}
      </div>
    </main>
  );
}
