// Ported from cm-app's hooks/useAuth.tsx — client-side fail-fast only; the
// real enforcement is the Postgres trigger on Supabase's auth.users table
// (cm-app's supabase/restrict_email_domains.sql), unchanged by this file.
const ROOT_DOMAIN = "christuniversity.in";

export function isAllowedEmail(email: string): boolean {
  const lower = email.toLowerCase().trim();
  const at = lower.lastIndexOf("@");
  if (at === -1) return false;
  const domain = lower.slice(at + 1);
  return domain === ROOT_DOMAIN || domain.endsWith("." + ROOT_DOMAIN);
}
