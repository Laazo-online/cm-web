"use client";

import { useEffect, useRef, useState } from "react";
import { FormButton } from "../FormButton";
import { OtpInput } from "../OtpInput";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

const CODE_LENGTH = 6;
const RESEND_COOLDOWN = 30;

export function VerifyStep({ state, update, setError }: StepProps) {
  const { sendOtp, verifyOtp, clearOtpSession } = useAuth();
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(state.resetMode ? RESEND_COOLDOWN : 0);
  const [sent, setSent] = useState(Boolean(state.resetMode));
  const [sendingInitial, setSendingInitial] = useState(!state.resetMode);
  const [resent, setResent] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const initialSendFired = useRef(false);

  // Fires once, right when this step is first reached for a fresh signup —
  // mirrors cm-app's verify.tsx sending the initial code itself, including
  // clearing any stale Supabase session first. Skipped in reset mode: the
  // forgot-password flow already sent its own code before navigating here
  // (see EntryStep's handleForgotPassword in Task 15).
  useEffect(() => {
    if (initialSendFired.current || state.resetMode) return;
    initialSendFired.current = true;
    (async () => {
      try {
        await clearOtpSession();
        const error = await sendOtp(state.email);
        if (!mounted.current) return;
        if (error) setError(error);
        else {
          setSent(true);
          setCooldown(RESEND_COOLDOWN);
        }
      } catch {
        if (mounted.current) setError("We couldn’t request a code. Please try again.");
      } finally {
        if (mounted.current) setSendingInitial(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async (token: string) => {
    setError(null);
    setSubmitting(true);
    const error = await verifyOtp(state.email, token);
    if (!mounted.current) return;
    setSubmitting(false);
    if (error) {
      setError(error);
      setCode("");
      return;
    }
    update({ step: state.resetMode ? "reset-password" : "verify-age" });
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: auto-submit once all 6 digits are entered
    if (code.length === CODE_LENGTH && !submitting) handleVerify(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const handleResend = async () => {
    if (cooldown > 0 || resending || sendingInitial) return;
    setError(null);
    setResent(false);
    setResending(true);
    try {
      const error = await sendOtp(state.email);
      if (!mounted.current) return;
      if (error) setError(error);
      else {
        setSent(true);
        setResent(true);
        setCooldown(RESEND_COOLDOWN);
      }
    } catch {
      if (mounted.current) setError("We couldn’t request a code. Please try again.");
    } finally {
      if (mounted.current) setResending(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <p
        className="text-[15px] leading-normal text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {sendingInitial || resending ? "Requesting a 6-digit code for" : sent ? "We sent a 6-digit code to" : "We couldn’t send a code to"}{" "}
        <span className="text-(--sand-300)">{state.email}</span>.
      </p>
      {sent && <p className="text-sm text-(--text-muted)">Don&apos;t see it? Check your spam folder too.</p>}
      <OtpInput
        length={CODE_LENGTH}
        value={code}
        onChange={setCode}
        disabled={submitting || !sent}
      />
      {resent && <p role="status">A new code is on its way.</p>}
      <div
        className="flex items-center gap-2 text-[13px]"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {sent && <span className="text-(--paper-dim)">Didn&rsquo;t get it?</span>}
        <button
          type="button"
          onClick={handleResend}
          disabled={sendingInitial || cooldown > 0 || resending}
          className="font-medium text-(--sand-400) hover:enabled:text-(--sand-300) disabled:text-(--smoke)"
        >
          {sendingInitial || resending
            ? "Sending…"
            : cooldown > 0
              ? `Resend in ${cooldown}s`
              : sent ? "Resend code" : "Try sending again"}
        </button>
      </div>
      <FormButton
        type="button"
        onClick={() => handleVerify(code)}
        disabled={!sent || code.length < CODE_LENGTH || submitting}
      >
        {submitting ? "Verifying…" : "Verify"}
      </FormButton>
    </div>
  );
}
