export function isAllowedEmail(email: string): boolean {
  return /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+christuniversity\.in$/i.test(email.trim());
}
