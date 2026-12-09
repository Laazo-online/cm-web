"use client";

import { useState, type FormEvent } from "react";
import { AuthCard } from "../AuthCard";
import { ErrorBanner } from "../ErrorBanner";
import { FormButton } from "../FormButton";
import { FormInput } from "../FormInput";
import { useAuth } from "@/hooks/useAuth";
import { allowAnyEmail } from "@/lib/allowedEmail";
import type { StepProps } from "../AuthFlow";

export function EntryStep({ state, update, error, setError, finish }: StepProps) {
  const { checkEmail, login, requestPasswordReset } = useAuth();
  const [email, setEmail] = useState(state.email);
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleSignupSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const { exists, blocked, error } = await checkEmail(email);
    setSubmitting(false);
    if (error) {
      setError(error);
      return;
    }
    if (blocked) {
      update({ step: "restricted" });
      return;
    }
    if (exists) {
      update({ mode: "login", email: email.trim() });
      return;
    }
    update({ email: email.trim(), step: "verify" });
  };

  const handleLoginSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const error = await login(email, password);
    setSubmitting(false);
    if (error) {
      setError(error);
      return;
    }
    finish();
  };

  const handleForgotPassword = async () => {
    if (email.length < 5) {
      setError("Enter your email first.");
      return;
    }
    setError(null);
    setResetting(true);
    const error = await requestPasswordReset(email);
    setResetting(false);
    if (error) {
      setError(error);
      return;
    }
    update({ email: email.trim(), resetMode: true, step: "verify" });
  };

  return (
    <AuthCard
      backHref="/"
      title={state.mode === "signup" ? (allowAnyEmail ? "Your email." : "Your campus email.") : "Log back in."}
      eyebrow={state.mode === "login" ? "Welcome back" : undefined}
      subtitle={state.mode === "signup" ? (allowAnyEmail ? "Enter your email to get a code." : "Use your Christ University department email to get a code.") : undefined}
      actions={
        <div role="group" aria-label="Account access" className="inline-flex rounded-full bg-(--surface-inset) p-1">
          {(["login", "signup"] as const).map(mode => (
            <button key={mode} type="button" aria-pressed={state.mode === mode}
              disabled={submitting || resetting}
              className="min-h-10 rounded-full px-4 text-sm font-semibold text-(--text-muted) transition-colors aria-pressed:bg-(--accent) aria-pressed:text-(--accent-text)"
              onClick={() => {
                if (mode === state.mode) return;
                setPassword("");
                update({ mode, email });
              }}>
              {mode === "login" ? "Log in" : "Sign up"}
            </button>
          ))}
        </div>
      }
    >
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {state.mode === "signup" ? (
        <form className="flex flex-col gap-5 sm:gap-6" onSubmit={handleSignupSubmit}>
          <FormInput
            label="Email address"
            type="email"
            placeholder="name@university.in"
            autoCapitalize="none"
            autoCorrect="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            required
          />
          <div className="space-y-2 rounded-2xl border border-(--hairline) bg-(--bg) px-5 py-5 text-[15px] leading-6 text-(--text-muted)">
            <p>We send a one-time 6-digit code to confirm you&apos;re a student.</p>
            <p>Nothing else. No profile, no photos, no socials until you decide.</p>
          </div>
          <div className="flex items-start gap-3 text-sm leading-6 text-(--text-muted)">
            <input type="checkbox" aria-labelledby="signup-consent" checked={termsAccepted}
              onChange={event => setTermsAccepted(event.target.checked)} className="mt-0.5 size-5 shrink-0 accent-(--accent)" />
            <span id="signup-consent">By continuing, I agree to the{" "}
              <a className="text-(--accent) underline" href="/terms" target="_blank" rel="noopener noreferrer">Terms &amp; Conditions</a>{" "}
              and acknowledge the{" "}
              <a className="text-(--accent) underline" href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
            </span>
          </div>
          <FormButton
            disabled={submitting || email.length < 5 || !termsAccepted}
          >
            {submitting ? "Continuing…" : "Continue"}
          </FormButton>
        </form>
      ) : (
        <form className="flex flex-col gap-5 sm:gap-6" onSubmit={handleLoginSubmit}>
          <FormInput
            label="Email address"
            type="email"
            autoCapitalize="none"
            autoCorrect="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            required
          />
          <FormInput
            label="Password"
            type="password"
            autoCapitalize="none"
            autoCorrect="off"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
            required
          />
          <button
            type="button"
            onClick={handleForgotPassword}
            disabled={resetting || submitting}
            className="self-start text-[13px] font-medium text-(--sand-400) hover:text-(--sand-300) disabled:opacity-40"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {resetting ? "Sending code…" : "Forgot password?"}
          </button>
          <FormButton
            disabled={resetting || submitting || email.length < 5 || password.length < 1}
          >
            {submitting ? "Logging in…" : "Log in"}
          </FormButton>
        </form>
      )}
    </AuthCard>
  );
}
