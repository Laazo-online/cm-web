"use client";

import { useState, type FormEvent } from "react";
import { FormButton } from "../FormButton";
import { FormInput } from "../FormInput";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function EntryStep({ state, update, setError, finish }: StepProps) {
  const { checkEmail, login, requestPasswordReset } = useAuth();
  const [email, setEmail] = useState(state.email);
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [existingEmailNote, setExistingEmailNote] = useState(false);

  const handleSignupSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setExistingEmailNote(false);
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
      setExistingEmailNote(true);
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
    <div className="flex flex-col gap-6">
      <div className="flex gap-2 rounded-full bg-(--fern-800) p-1">
        <button
          type="button"
          onClick={() => update({ mode: "signup" })}
          className={`h-10 flex-1 rounded-full text-[14px] font-medium transition-colors ${
            state.mode === "signup"
              ? "bg-(--sand-500) text-(--accent-text)"
              : "text-(--paper-dim)"
          }`}
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Sign up
        </button>
        <button
          type="button"
          onClick={() => update({ mode: "login" })}
          className={`h-10 flex-1 rounded-full text-[14px] font-medium transition-colors ${
            state.mode === "login"
              ? "bg-(--sand-500) text-(--accent-text)"
              : "text-(--paper-dim)"
          }`}
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Log in
        </button>
      </div>

      {existingEmailNote && state.mode === "login" && (
        <p
          className="text-[13px] text-(--sand-400)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          That email&rsquo;s already registered — enter your password to log in.
        </p>
      )}

      {state.mode === "signup" ? (
        <form className="flex flex-col gap-5" onSubmit={handleSignupSubmit}>
          <FormInput
            label="University email"
            type="email"
            placeholder="name@university.in"
            autoCapitalize="none"
            autoCorrect="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            required
          />
          <label
            className="flex items-start gap-2 text-[13px] text-(--paper-dim)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(event) => setTermsAccepted(event.target.checked)}
              className="mt-0.5"
            />
            I agree to the Terms and Privacy Policy.
          </label>
          <FormButton
            disabled={submitting || email.length < 5 || !termsAccepted}
          >
            {submitting ? "Continuing…" : "Continue"}
          </FormButton>
        </form>
      ) : (
        <form className="flex flex-col gap-5" onSubmit={handleLoginSubmit}>
          <FormInput
            label="University email"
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
            disabled={resetting}
            className="self-start text-[13px] font-medium text-(--sand-400) hover:text-(--sand-300) disabled:opacity-40"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {resetting ? "Sending code…" : "Forgot password?"}
          </button>
          <FormButton
            disabled={submitting || email.length < 5 || password.length < 1}
          >
            {submitting ? "Logging in…" : "Log in"}
          </FormButton>
        </form>
      )}
    </div>
  );
}
