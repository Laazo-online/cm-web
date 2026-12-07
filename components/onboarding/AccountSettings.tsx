"use client";

import type { ReactNode } from "react";
import { AgeRangeSlider } from "./AgeRangeSlider";
import { OwnPhotos, RetakeTile } from "./AccountMedia";
import { ProfileContact } from "./ProfileContact";
import { DialogFrame } from "../chat/DialogFrame";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { authGeneration } from "@/lib/authLifecycle";
import {
  changeAccountPassword,
  deleteOwnAccount,
  preferencesError,
  savePreferences,
  unpauseAccount,
  type AccountProfile,
} from "@/lib/accountSettings";
import type { Gender } from "@/lib/onboarding";

const labels: Record<Gender, string> = {
  man: "Man",
  woman: "Woman",
  non_binary: "Non-binary",
};
const button =
  "rounded-full border border-(--border-subtle) px-5 py-2 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";
const input =
  "w-full min-w-0 rounded-xl border border-(--border-subtle) bg-(--fern-900) p-3 text-(--paper-dim) focus-visible:outline-2 focus-visible:outline-(--sand-300)";

export function AccountSettings({
  account,
  datingComplete,
  friends,
  origin,
  activation,
  signOut,
  busy,
  onBusyChange,
  onSaved,
}: {
  friends: boolean;
  origin: "friends" | "dating";
  activation: ReactNode;
  signOut: ReactNode;
  account: AccountProfile;
  datingComplete: boolean;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onSaved: (account: AccountProfile) => void;
}) {
  const router = useRouter(),
    { logout } = useAuth();
  const mounted = useRef(false),
    running = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [lookingOpen, setLookingOpen] = useState(false);
  const [lookingFor, setLookingFor] = useState<Gender[]>(
    account.lookingFor ?? [],
  );
  const [minimum, setMinimum] = useState(
      String(account.agePreferenceMin ?? 18),
    ),
    [maximum, setMaximum] = useState(String(account.agePreferenceMax ?? 30));
  const [passwordOpen, setPasswordOpen] = useState(false),
    [currentPassword, setCurrentPassword] = useState(""),
    [newPassword, setNewPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false),
    [understood, setUnderstood] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const clearSecrets = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirm("");
  };
  const current = (generation: number) =>
    mounted.current && generation === authGeneration();
  async function run(
    action: () => Promise<AccountProfile | void>,
    success: string,
    password = false,
    afterSave?: () => void,
  ) {
    if (running.current || busy) return;
    running.current = true;
    onBusyChange(true);
    setError(null);
    setMessage(null);
    const generation = authGeneration();
    try {
      const result = await action();
      if (!current(generation)) return;
      if (result) {
        onSaved(result);
        setLookingFor(result.lookingFor ?? []);
        setMinimum(String(result.agePreferenceMin ?? 18));
        setMaximum(String(result.agePreferenceMax ?? 30));
      }
      if (password) {
        clearSecrets();
        setPasswordOpen(false);
      }
      afterSave?.();
      setMessage(success);
    } catch (e) {
      if (current(generation))
        setError(
          e instanceof Error ? e.message : "Could not save your changes.",
        );
    } finally {
      if (current(generation)) {
        running.current = false;
        onBusyChange(false);
      }
    }
  }
  async function remove() {
    if (running.current || busy || !understood) return;
    running.current = true;
    onBusyChange(true);
    setError(null);
    setMessage(null);
    const result = await deleteOwnAccount(account.id);
    if (
      !mounted.current ||
      (result.generation !== null && !current(result.generation))
    )
      return;
    if (result.error) {
      setError(result.error);
      running.current = false;
      onBusyChange(false);
      return;
    }
    clearSecrets();
    await logout();
    if (
      mounted.current &&
      result.generation !== null &&
      authGeneration() === result.generation + 1
    )
      router.replace("/login");
  }
  const draft = {
    lookingFor,
    agePreferenceMin: minimum.trim() ? Number(minimum) : NaN,
    agePreferenceMax: maximum.trim() ? Number(maximum) : NaN,
  };
  const invalidPreferences = preferencesError(draft);
  const dirty =
    JSON.stringify(lookingFor) !== JSON.stringify(account.lookingFor ?? []) ||
    Number(minimum) !== (account.agePreferenceMin ?? 18) ||
    Number(maximum) !== (account.agePreferenceMax ?? 30);
  const notices = (
    <>
      {error && (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="py-3 text-(--danger)"
        >
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="py-3">
          {message}
        </p>
      )}
    </>
  );
  const savedLooking = account.lookingFor ?? [];
  return (
    <>
      {!passwordOpen && !deleteOpen && !lookingOpen && notices}
      {account.status === "paused" &&
        account.pausedReason === "inactivity_flags" && (
          <section className="space-y-3" aria-labelledby="pause-heading">
            <h2 id="pause-heading" className="text-xl text-(--sand-300)">
              Resume your profile
            </h2>
            <p>
              Your profile was paused due to inactivity. Similar activity can
              lead to a ban.
            </p>
            <button
              className={button}
              disabled={busy}
              onClick={() =>
                void run(
                  () => unpauseAccount(account.id),
                  "Your profile is active again.",
                )
              }
            >
              Activate profile
            </button>
          </section>
        )}
      {activation}
      {datingComplete && (
        <>
          <OwnPhotos
            subject={account.id}
            busy={busy}
            onBusyChange={onBusyChange}
          />
          <section className="you-section">
            <h2>Matching</h2>
            <div className="space-y-8">
              <div className="flex justify-between">
                <span>Gender</span>
                <span className="text-(--text-muted)">
                  {account.gender ? labels[account.gender] : "Not set"}
                </span>
              </div>
              <div>
                <div className="flex justify-between gap-4">
                  <span>Looking for</span>
                  <span className="text-right text-(--text-muted)">
                    {savedLooking.length === 3
                      ? "Everyone"
                      : savedLooking.map((v) => labels[v]).join(" · ") ||
                        "Not set"}
                  </span>
                </div>
                <button
                  className={button + " mt-4"}
                  disabled={busy}
                  onClick={() => {
                    setLookingFor(savedLooking);
                    setLookingOpen(true);
                    setError(null);
                    setMessage(null);
                  }}
                >
                  Change
                </button>
              </div>
              <fieldset disabled={busy}>
                <legend className="mb-4">Age range</legend>
                <AgeRangeSlider
                  disabled={busy}
                  min={Number(minimum)}
                  max={Number(maximum)}
                  floor={Math.min(18, account.agePreferenceMin ?? 18)}
                  ceiling={Math.max(35, account.agePreferenceMax ?? 30)}
                  onChange={(min, max) => {
                    setMinimum(String(min));
                    setMaximum(String(max));
                  }}
                />
                {dirty && (
                  <button
                    className={button + " mt-4"}
                    disabled={!!invalidPreferences}
                    onClick={() =>
                      void run(
                        () => savePreferences(account.id, draft),
                        "Matching preferences saved.",
                      )
                    }
                  >
                    Done
                  </button>
                )}
              </fieldset>
            </div>
          </section>
          <RetakeTile
            subject={account.id}
            mode="dating"
            origin={origin}
            busy={busy}
          />
        </>
      )}
      {friends && (
        <RetakeTile
          subject={account.id}
          mode="friends"
          origin={origin}
          busy={busy}
        />
      )}
      <ProfileContact />
      {lookingOpen && (
        <DialogFrame
          title="Looking for -"
          onClose={() => {
            if (!busy) {
              setLookingFor(savedLooking);
              setLookingOpen(false);
            }
          }}
        >
          <p>
            Pick everyone you&apos;d like to meet. This shapes matches from here
            on.
          </p>
          <fieldset className="my-4 space-y-2" disabled={busy}>
            {(["woman", "man", "non_binary"] as Gender[]).map((g) => (
              <label
                key={g}
                className="flex items-center justify-between rounded-2xl border border-(--border-strong) p-4"
              >
                {labels[g]}
                <input
                  type="checkbox"
                  checked={lookingFor.includes(g)}
                  onChange={() =>
                    setLookingFor((prev) =>
                      prev.includes(g)
                        ? prev.filter((x) => x !== g)
                        : [...prev, g],
                    )
                  }
                />
              </label>
            ))}
          </fieldset>
          {notices}
          <button
            className="you-pill"
            disabled={busy || !!invalidPreferences}
            onClick={() =>
              void run(
                () => savePreferences(account.id, draft),
                "Matching preferences saved.",
                false,
                () => setLookingOpen(false),
              )
            }
          >
            Save
          </button>
        </DialogFrame>
      )}
      <section className="you-section">
        <h2>Account</h2>
        <div className="space-y-5">
          <button
            className="you-pill"
            disabled={busy}
            onClick={() => {
              setError(null);
              setMessage(null);
              setPasswordOpen(true);
            }}
          >
            Change password
          </button>
          {signOut}
          <button
            className="you-pill you-danger"
            disabled={busy}
            onClick={() => {
              setError(null);
              setMessage(null);
              setUnderstood(false);
              setDeleteOpen(true);
            }}
          >
            Delete profile
          </button>
        </div>
        {passwordOpen && (
          <DialogFrame
            title="Change password -"
            onClose={() => {
              if (!busy) {
                clearSecrets();
                setPasswordOpen(false);
                setError(null);
              }
            }}
          >
            {notices}
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run(
                  () =>
                    changeAccountPassword(
                      account.id,
                      currentPassword,
                      newPassword,
                      confirm,
                    ),
                  "Password changed. You are still signed in.",
                  true,
                );
              }}
            >
              <fieldset disabled={busy} className="space-y-3">
                <legend className="sr-only">Change password</legend>
                <p className="text-sm">
                  Use your current password to set a new one.
                </p>
                <label className="block">
                  Current password
                  <input
                    className={input}
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </label>
                <label className="block">
                  New password
                  <input
                    className={input}
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </label>
                <label className="block">
                  Confirm new password
                  <input
                    className={input}
                    type="password"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </label>
                <div className="flex flex-wrap gap-3">
                  <button
                    className={button}
                    type="submit"
                    disabled={!currentPassword || !newPassword || !confirm}
                  >
                    Save password
                  </button>
                  <button
                    className={button}
                    type="button"
                    onClick={() => {
                      clearSecrets();
                      setPasswordOpen(false);
                      setError(null);
                    }}
                  >
                    Cancel password change
                  </button>
                </div>
              </fieldset>
            </form>
          </DialogFrame>
        )}
        {deleteOpen && (
          <DialogFrame
            title="Delete your profile?"
            onClose={() => {
              if (!busy) {
                setDeleteOpen(false);
                setError(null);
              }
            }}
          >
            {notices}
            <p>
              This is the real thing - your account, matches, conversations and
              photos are permanently erased. Nobody gets notified, and nothing
              can be recovered.
            </p>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                disabled={busy}
                checked={understood}
                onChange={(e) => setUnderstood(e.target.checked)}
              />
              I understand this cannot be undone.
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                className={button}
                disabled={busy || !understood}
                onClick={() => void remove()}
              >
                Delete everything
              </button>
              <button
                className={button}
                disabled={busy}
                onClick={() => {
                  setDeleteOpen(false);
                  setError(null);
                }}
              >
                Cancel deletion
              </button>
            </div>
          </DialogFrame>
        )}
      </section>

      {busy && <p role="status">Account action in progress...</p>}
    </>
  );
}
