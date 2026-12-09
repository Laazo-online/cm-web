export const allowAnyEmail = process.env.NODE_ENV === "development";

export const emailInstruction = allowAnyEmail
  ? "Enter a valid email address."
  : "Use your Christ University department email.";

export function isAllowedEmail(email: string): boolean {
  if (allowAnyEmail) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+christuniversity\.in$/i.test(email.trim());
}
