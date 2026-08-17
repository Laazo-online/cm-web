// One-shot handoff for the date of birth confirmed during signup's age gate
// (components/auth/steps/VerifyAgeStep.tsx) so onboarding/profile-basics
// doesn't have to ask for it a second time — the web equivalent of cm-app's
// lib/pendingSignup.ts, using sessionStorage instead of AsyncStorage since
// there's no on-device secure storage layer here and this isn't sensitive
// data (just an unsubmitted birth date, already age-gated client-side).
// sessionStorage also naturally expires the stash at tab close, which is
// the right lifetime for a value that's only ever meant to survive one
// signup pass.
const KEY = "cm-pending-signup-dob";

export function stashPendingSignupDob(dateOfBirth: string): void {
  try {
    sessionStorage.setItem(KEY, dateOfBirth);
  } catch {
    // Best-effort — a storage failure (private browsing, quota) just means
    // profile-basics falls back to asking for the date directly.
  }
}

// Read-once: clears the stash so a later profile-basics visit (e.g. the
// user navigates back and forward again) doesn't silently reuse a stale
// value instead of whatever they'd actually enter.
export function takePendingSignupDob(): string | null {
  try {
    const value = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return value;
  } catch {
    return null;
  }
}
