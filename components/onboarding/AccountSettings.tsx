"use client";

import { validatePassword } from "@/lib/passwordValidation";
import type { ReactNode } from "react";
import { FormInput } from "../auth/FormInput";
import { AgeRangeSlider } from "./AgeRangeSlider";
import { OwnPhotos, RetakeTile } from "./AccountMedia";
import { ProfileContact } from "./ProfileContact";
import { YouSheet } from "./YouSheet";
import { useEffect, useRef, useState } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import {
  changeAccountPassword,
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
export function AccountSettings({
  account,
  datingComplete,
  friends,
  origin,
  activation,
  signOut,
  onDelete,
  busy,
  onBusyChange,
  onSaved,
}: {
  friends: boolean;
  origin: "friends" | "dating";
  activation: ReactNode;
  signOut: ReactNode;
  onDelete: () => void;
  account: AccountProfile;
  datingComplete: boolean;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onSaved: (account: AccountProfile) => void;
}) {
  const mounted = useRef(false),
    running = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [lookingOpen, setLookingOpen] = useState(false);
  const [lookingFor, setLookingFor] = useState<Gender[]>(
    account.lookingFor ?? [],
  );
  const [ageDraft, setAgeDraft] = useState<{ min: number; max: number } | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false),
    [currentPassword, setCurrentPassword] = useState(""),
    [newPassword, setNewPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const strengthError = newPassword ? validatePassword(newPassword) : null;
  const mismatch = confirm.length > 0 && newPassword !== confirm;
  const canSavePassword = Boolean(currentPassword && newPassword && newPassword === confirm && !strengthError);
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
        if (!lookingOpen) setAgeDraft(null);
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
  const savedLooking = account.lookingFor ?? [];
  const minimum = ageDraft?.min ?? account.agePreferenceMin ?? 18;
  const maximum = ageDraft?.max ?? account.agePreferenceMax ?? 30;
  const draft = {
    lookingFor: lookingOpen ? lookingFor : savedLooking,
    agePreferenceMin: lookingOpen ? account.agePreferenceMin ?? 18 : minimum,
    agePreferenceMax: lookingOpen ? account.agePreferenceMax ?? 30 : maximum,
  };
  const invalidPreferences = preferencesError(draft);
  const dirty =
    minimum !== (account.agePreferenceMin ?? 18) ||
    maximum !== (account.agePreferenceMax ?? 30);
  const canReactivate =
    account.status === "paused" && account.pausedReason === "inactivity_flags";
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
  return (
    <>
      {!passwordOpen && !lookingOpen && notices}
      {(account.status === "paused" || account.admissionStatus === "on_pause") && (
        <section className="you-pause">
          <h2>New Dating matches are paused</h2>
          <p>
            {account.pausedReason === "absence" &&
              "Your profile was paused after a period away. "}
            {canReactivate &&
              "Your profile was paused due to inactivity. Repeated inactivity may lead to a ban. "}
            You can still open and reply to existing chats.
          </p>
          {canReactivate && (
            <button
              className={button + " lz-primary"}
              disabled={busy}
              onClick={() =>
                void run(
                  () => unpauseAccount(account.id),
                  "Your profile is active again.",
                )
              }
            >
              {busy ? "Activating…" : "Activate profile"}
            </button>
          )}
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
                  <span className="shrink-0">Looking for</span>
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
                  min={minimum}
                  max={maximum}
                  floor={Math.min(18, account.agePreferenceMin ?? 18)}
                  ceiling={Math.max(35, account.agePreferenceMax ?? 30)}
                  onChange={(min, max) => setAgeDraft({ min, max })}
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
        <YouSheet busy={busy}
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
                className="you-option"
              >
                {labels[g]}
                <input
                  className="sr-only"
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
                {lookingFor.includes(g) && <span aria-hidden="true">✓</span>}
              </label>
            ))}
          </fieldset>
          {notices}
          <button
            className="you-pill lz-primary"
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
            {busy ? "Saving…" : "Save"}
          </button>
        </YouSheet>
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
              onDelete();
            }}
          >
            Delete profile
          </button>
        </div>
        {passwordOpen && (
          <YouSheet busy={busy}
            title="Change password"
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
                if (!canSavePassword || busy) return;
                void run(
                  () =>
                    changeAccountPassword(
                      account.id,
                      currentPassword,
                      newPassword,
                      confirm,
                    ),
                  "Password changed.",
                  true,
                );
              }}
            >
              <fieldset disabled={busy} className="space-y-3">
                <legend className="sr-only">Change password</legend>
                <p className="text-sm">
                  Use your current password to set a new one.
                </p>
                <FormInput
                  label="Current password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
                <FormInput
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
                {strengthError && <p className="text-sm text-(--danger)">{strengthError}</p>}
                <FormInput
                  label="Confirm new password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={mismatch}
                  aria-describedby={mismatch ? "change-password-mismatch" : undefined}
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                />
                {mismatch && <p id="change-password-mismatch" role="status" className="text-sm text-(--danger)">Passwords do not match.</p>}
                <div>
                  <button
                    className="you-pill lz-primary"
                    type="submit"
                    disabled={!canSavePassword || busy}
                  >
                    {busy ? "Saving…" : "Save"}
                  </button>
                </div>
              </fieldset>
            </form>
          </YouSheet>
        )}
      </section>

      {busy && <p role="status">Account action in progress...</p>}
    </>
  );
}
