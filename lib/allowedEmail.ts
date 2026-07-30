// Ported verbatim from cm-app's hooks/useAuth.tsx — requires a
// christuniversity.in subdomain (the bare root domain is not allowed) or
// laazo.online (bare or subdomain). Client-side fail-fast only; the real
// enforcement is the Postgres trigger on Supabase's auth.users table
// (supabase/restrict_email_domains.sql in cm-server), unchanged by this file.
const CHRIST_ROOT_DOMAIN = "christuniversity.in";
const LAAZO_ROOT_DOMAIN = "laazo.online";

export function isAllowedEmail(email: string): boolean {
  const lower = email.toLowerCase().trim();
  const at = lower.lastIndexOf("@");
  if (at === -1) return false;
  const domain = lower.slice(at + 1);
  if (domain.endsWith("." + CHRIST_ROOT_DOMAIN)) return true;
  return domain === LAAZO_ROOT_DOMAIN || domain.endsWith("." + LAAZO_ROOT_DOMAIN);
}
