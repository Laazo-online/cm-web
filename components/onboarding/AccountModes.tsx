"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ActivationGuard } from "@/lib/activationGuard";
import { accountMessage } from "@/lib/accountPresentation";
import { useAuth } from "@/hooks/useAuth";
import { authGeneration } from "@/lib/authLifecycle";
import { cmGet } from "@/lib/cmClient";
import { validAccountProfile, type AccountProfile } from "@/lib/accountSettings";
import { AccountSettings } from "./AccountSettings";
import { AccountMedia } from "./AccountMedia";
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
        if(["active","paused"].includes(me.status))window.dispatchEvent(new CustomEvent("cm-account-session-restored",{detail:{subject:s.subject,generation:authGeneration()}}));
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
  return (
    <main className="h-full w-full overflow-y-auto bg-(--fern-800) p-8 text-(--paper-dim)">
      <div className="mx-auto max-w-xl space-y-5 rounded-3xl border border-(--border-subtle) bg-(--fern-700) p-8">
        <h1 className="text-3xl text-(--sand-300)">
          {mode === "friends" ? "Friends" : "Your account"}
        </h1>
        {error && <p role="alert">{error}</p>}
        {!account && !error && <p role="status">Loading your account...</p>}
        {account && status && (
          <>
            <p>{account.displayHandle ?? "Your account"}</p>
            {restricted ? (
              <p>
                Your account is unavailable. Refresh your status or sign out.
              </p>
            ) : (
              <>
                {accountMessage(
                  account,
                  status.onboardingStatus === "completed",
                ) && (
                  <p>
                    {accountMessage(
                      account,
                      status.onboardingStatus === "completed",
                    )}
                  </p>
                )}
                {mode === "friends" && (
                  <p>
                    Your Friends profile is complete. Friends conversations and
                    discovery are not yet available on web.
                  </p>
                )}
                <button
                  className="w-full rounded-full bg-(--sand-500) px-6 py-3 font-semibold text-(--accent-text) disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sand-300)"
                  disabled={busy || settingsBusy}
                  onClick={activate}
                >
                  {mode === "friends"
                    ? status.onboardingStatus === "completed"
                      ? "Open Dating"
                      : "Activate or continue Dating"
                    : status.friends.completed
                      ? "Open Friends"
                      : "Activate or continue Friends"}
                </button>
                <AccountSettings account={account} datingComplete={status.onboardingStatus === "completed"} busy={busy || settingsBusy} onBusyChange={setSettingsBusy} onSaved={next=>{setAccount(next);window.dispatchEvent(new Event("cm-account-updated"));}} />
                <AccountMedia key={account.id} subject={account.id} dating={status.onboardingStatus==="completed"} friends={status.friends.completed} origin={mode} busy={busy||settingsBusy} onBusyChange={setSettingsBusy}/>
              </>
            )}{" "}
          </>
        )}
        <p>
          <button
            disabled={settingsBusy}
            className="rounded-full border border-(--sand-400) px-5 py-2 text-(--sand-300) focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={() => {
              action.invalidate();
              setAccount(null);
              setStatus(null);
              setError(null);
              setVersion((v) => v + 1);
            }}
          >
            Refresh status
          </button>
        </p>
        <p>
          <button
            disabled={settingsBusy}
            className="rounded-full border border-(--border-subtle) px-5 py-2 text-(--paper-dim) focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={() => {
              void (async () => {
                action.invalidate();
                await logout();
                if (!mounted.current) return;
                setAccount(null);
                setStatus(null);
                setSubject(null);
                router.push("/login");
              })();
            }}
          >
            Sign out
          </button>
        </p>
      </div>
    </main>
  );
}
