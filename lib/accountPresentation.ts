export interface AccountPresentation {
  status: string;
  profileStatus: string;
  admissionStatus: string;
  lookingFor: string[] | null;
  waitlisted: boolean;
  pausedReason: string | null;
}
export function accountMessage(
  account: AccountPresentation,
  datingComplete: boolean,
): string | null {
  if (["suspended", "deleted"].includes(account.status))
    return "Your account is unavailable.";
  if (account.status === "paused" || account.admissionStatus === "on_pause") {
    if (account.pausedReason === "absence")
      return "Your account is paused after an absence.";
    if (account.pausedReason === "inactivity_flags")
      return "Your account is paused due to inactivity.";
    return "Your account is paused.";
  }
  if (!datingComplete) return null;
  if (account.profileStatus === "pending")
    return "Your Dating profile is being prepared.";
  if (account.profileStatus === "failed")
    return "Your Dating profile could not be prepared. Server recovery may run; refresh to check again.";
  if (account.admissionStatus === "pending_clearance")
    return "Clearance applies to matches with women.";
  if (account.waitlisted)
    return "Matches are handed out fairly, a few at a time.";
  return null;
}
