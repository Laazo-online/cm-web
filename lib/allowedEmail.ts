const reviewEmails = new Set([
  "googletesting1@laazo.online",
  "googletesting2@laazo.online",
  "googlereview-onboarding@laazo.online",
  "googlereview-minorcheck@laazo.online",
]);

export const emailInstruction = "Use your Christ University department email.";

export function isAllowedEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return reviewEmails.has(normalized) ||
    /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+christuniversity\.in$/i.test(normalized);
}
