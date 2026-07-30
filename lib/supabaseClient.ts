import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// OTP-only usage, mirroring cm-app's lib/supabase.ts scope exactly — never
// used for ongoing API access. cm-server owns all session state past OTP
// verification (see lib/server/session.ts).
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
