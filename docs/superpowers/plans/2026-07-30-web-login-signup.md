# Web Login/Signup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a real login/signup flow on cm-web (currently a `#download` stub), functionally equivalent to cm-app's `(auth)` flow, styled to match the landing page's fern/sand design system.

**Architecture:** A single `/login` route hosts a client-side wizard (`AuthFlow`) that steps through signup/login/OTP/age-gate/password screens via component state (not separate URLs). Every cm-server auth call is proxied through cm-web's own Next.js Route Handlers (`app/api/auth/*`), which set cm-server's access/refresh tokens as httpOnly cookies — the browser never holds them directly. OTP send/verify calls Supabase directly from the browser via the public anon key, exactly like cm-app.

**Tech Stack:** Next.js 16 (App Router, Route Handlers, `next/headers` cookies), React 19, Tailwind v4 (existing `globals.css` tokens), `@supabase/supabase-js` (new dependency), Bun.

## Global Constraints

- All cm-server `/auth/*` calls go through cm-web's own `/api/auth/*` Route Handlers — never called directly from the browser. This is the only way any of this reaches cm-server; there is no CORS configuration on cm-server for the web origin, by design.
- OTP send/verify (`supabase.auth.signInWithOtp`/`verifyOtp`) is the one exception — called directly from the browser via `@supabase/supabase-js` with the public anon key.
- cm-server's session tokens (`accessToken`/`refreshToken`) must never appear in a browser-visible response body, `localStorage`, or `sessionStorage` — only as httpOnly cookies (`cm_at`, `cm_rt`), `secure` in production, `sameSite: "lax"`, `path: "/"`.
- cm-server's refresh tokens are single-use and rotate on every `POST /auth/refresh` call. Any code path that reads `cm_rt` to refresh must overwrite the cookie with the newly rotated token every time — failing to do so causes the next refresh to look like replay of an already-used token, which cm-server treats as theft and revokes the whole session family (see `packages/db/src/schema/auth-sessions.ts`'s `familyId`).
- Single route `/login` hosts the entire wizard via internal `step`/`mode` state — no per-step URLs. Browser back/forward is not wired to wizard steps; an in-card `‹` steps back locally instead.
- Successful signup or login redirects to `/welcome`, a placeholder page — not real onboarding (out of scope; cm-web has no onboarding/matches/chat UI yet).
- Password rules (ported verbatim from cm-app's `PasswordForm.tsx`): ≥8 characters, ≥1 uppercase letter, ≥1 digit, ≥1 special character.
- University email allow-list (ported verbatim from cm-app's `useAuth.tsx`): `*.christuniversity.in` subdomains (not the bare root domain) + `laazo.online` (bare or subdomain). Client-side fail-fast only — the real enforcement is an existing Postgres trigger, unchanged by this work.
- No new dependency besides `@supabase/supabase-js`. No new state-management or testing library.
- **cm-web has no automated test runner** (no Jest/Vitest configured) — same situation as cm-app. Verification per task is `next build` (typecheck) + `bun run lint`, plus a manual/curl check described in that task's steps. Do not introduce a test framework as a side effect of this work.
- Code style matches existing cm-web files: double-quoted strings, semicolons, `"use client"` at the top of client files (see `hooks/useClickOutside.ts`).
- Styling reuses existing `globals.css` tokens only (fern/sand palette, `--font-lz-heading` for headlines, `--font-lz-sans` for body, `--font-lz-mono` for eyebrows) — Instrument Serif (`--font-display`) is reserved for the landing page itself, not reused here. One small addition is allowed: `--danger`/`--danger-bg` tokens, since no error color exists in `globals.css` today.
- Full design context: `cm-web/docs/superpowers/specs/2026-07-30-web-login-signup-design.md`.

---

### Task 1: Environment & dependency setup

**Files:**

- Create: `cm-web/.env.example`
- Modify: `cm-web/.gitignore`
- Modify: `cm-web/package.json` (via `bun add`, not a manual edit)

**Interfaces:**

- Produces: `CM_SERVER_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` env vars, read by later tasks' `lib/server/cmServer.ts` and `lib/supabaseClient.ts`. `@supabase/supabase-js` package available for import.

- [ ] **Step 1: Add the Supabase JS client dependency**

Run: `cd e:/campus-meet/cm-web && bun add @supabase/supabase-js`

- [ ] **Step 2: Fix `.gitignore` so `.env.example` can actually be committed**

cm-web's current `.gitignore` has a blanket `.env*` line (the stock `create-next-app` default), which would also ignore `.env.example` — unlike cm-app's and cm-server's `.gitignore`, which only ignore real env files and keep `.env.example` tracked. Match that sibling-repo convention.

In `cm-web/.gitignore`, replace:

```
# env files (can opt-in for committing if needed)
.env*
```

with:

```
# env files
.env
.env.local
.env.*.local
```

- [ ] **Step 3: Create `cm-web/.env.example`**

```
# Server-only — never exposed to the browser. Base URL of the cm-server API
# this Next.js app proxies auth calls to.
CM_SERVER_URL=http://localhost:3000

# Public — same Supabase project cm-app already uses. Only used for OTP
# send/verify (@supabase/supabase-js), never for ongoing API access.
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...your-anon-key-here
```

- [ ] **Step 4: Verify**

Run: `cd e:/campus-meet/cm-web && bun run lint && bun run build`
Expected: both succeed (env vars being placeholders is fine — nothing reads them at build time yet).

Copy `.env.example` to `.env.local` and fill in real values (same Supabase project cm-app uses, plus your local cm-server URL) before Task 12 onward, where OTP send/verify is exercised for real.

- [ ] **Step 5: Commit**

```bash
git add .env.example .gitignore package.json bun.lock
git commit -m "chore: add supabase-js dependency and auth env vars"
```

---

### Task 2: Pure utility modules

**Files:**

- Create: `cm-web/lib/allowedEmail.ts`
- Create: `cm-web/lib/passwordValidation.ts`
- Create: `cm-web/lib/dob.ts`
- Create: `cm-web/lib/otpErrors.ts`

**Interfaces:**

- Produces: `isAllowedEmail(email: string): boolean`; `validatePassword(password: string): string | null`; `isValidDobString(value: string): boolean`, `calculateAgeFromDob(dob: string): number`, `getMinDobIso(): string`, `getMaxDobIso(): string`; `rateLimitMessage(error: { message?: string; status?: number }): string`, `verifyOtpErrorMessage(error: { message?: string; status?: number }): string`. Consumed by `hooks/useAuth.tsx` (Task 8) and the step components (Tasks 11–15).

- [ ] **Step 1: Create `cm-web/lib/allowedEmail.ts`**

```ts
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
  return (
    domain === LAAZO_ROOT_DOMAIN || domain.endsWith("." + LAAZO_ROOT_DOMAIN)
  );
}
```

- [ ] **Step 2: Create `cm-web/lib/passwordValidation.ts`**

```ts
// Ported verbatim from cm-app's components/PasswordForm.tsx.
export function validatePassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(password))
    return "Password must contain at least one uppercase letter.";
  if (!/\d/.test(password)) return "Password must contain at least one number.";
  if (!/[^A-Za-z\d]/.test(password))
    return "Password must contain at least one special character.";
  return null;
}
```

- [ ] **Step 3: Create `cm-web/lib/dob.ts`**

```ts
// Age math ported from cm-app's lib/dob.ts. getMinDobIso/getMaxDobIso are
// web-specific: cm-app returns a Date for its native picker's minimumDate;
// a native <input type="date"> instead needs "YYYY-MM-DD" strings for its
// min/max attributes.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DOB_AGE = 35;

export function isValidDobString(value: string): boolean {
  return DATE_PATTERN.test(value);
}

export function calculateAgeFromDob(dob: string): number {
  const [year, month, day] = dob.split("-").map(Number);
  const birthDate = new Date(year, month - 1, day);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const hasHadBirthdayThisYear =
    today.getMonth() > birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() &&
      today.getDate() >= birthDate.getDate());
  if (!hasHadBirthdayThisYear) age -= 1;
  return age;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Oldest selectable birth date — recomputed from today on every call, same
// rolling-forward behavior as cm-app's getMinimumDob.
export function getMinDobIso(): string {
  const today = new Date();
  return toIsoDate(
    new Date(
      today.getFullYear() - MAX_DOB_AGE,
      today.getMonth(),
      today.getDate(),
    ),
  );
}

// Newest selectable birth date — today, so a future date of birth can't be picked.
export function getMaxDobIso(): string {
  return toIsoDate(new Date());
}
```

- [ ] **Step 4: Create `cm-web/lib/otpErrors.ts`**

```ts
// Ported verbatim from cm-app's hooks/useAuth.tsx.
export function rateLimitMessage(error: {
  message?: string;
  status?: number;
}): string {
  const msg = error.message?.toLowerCase() ?? "";
  const isRateLimit =
    error.status === 429 ||
    msg.includes("rate limit") ||
    msg.includes("over_email_send_rate_limit") ||
    msg.includes("too many");
  return isRateLimit
    ? "We're seeing unusual traffic right now. Please try again in a few minutes."
    : (error.message ?? "Something went wrong.");
}

export function verifyOtpErrorMessage(error: {
  message?: string;
  status?: number;
}): string {
  const msg = error.message?.toLowerCase() ?? "";
  const isRateLimit =
    error.status === 429 ||
    msg.includes("rate limit") ||
    msg.includes("too many");
  if (isRateLimit) {
    return "We're seeing unusual traffic right now. Please try again in a few minutes.";
  }
  const isExpiredOrInvalid =
    msg.includes("expired") || msg.includes("invalid") || msg.includes("token");
  if (isExpiredOrInvalid) {
    return "That code is incorrect or has expired. Request a new one and try again.";
  }
  return error.message ?? "Something went wrong. Please try again.";
}
```

- [ ] **Step 5: Verify**

Run: `cd e:/campus-meet/cm-web && bun run lint && bun run build`
Expected: both pass (these modules aren't imported anywhere yet, but must typecheck/lint cleanly on their own).

Manual sanity check (no test runner in this repo — see Global Constraints): run `bun run -e` isn't reliable for TS imports, so instead temporarily add `console.log(isAllowedEmail("a@cse.christuniversity.in"), isAllowedEmail("a@christuniversity.in"), isAllowedEmail("a@laazo.online"))` at the bottom of `lib/allowedEmail.ts`, run `bunx tsx lib/allowedEmail.ts`, confirm `true false true`, then remove the line. Do the same spot-check for `calculateAgeFromDob` with a known birthdate.

- [ ] **Step 6: Commit**

```bash
git add lib/allowedEmail.ts lib/passwordValidation.ts lib/dob.ts lib/otpErrors.ts
git commit -m "feat: port auth validation utilities from cm-app"
```

---

### Task 3: Browser Supabase client

**Files:**

- Create: `cm-web/lib/supabaseClient.ts`

**Interfaces:**

- Produces: `supabase` (a `SupabaseClient` singleton). Consumed by `hooks/useAuth.tsx` (Task 8) for OTP send/verify only.

- [ ] **Step 1: Create `cm-web/lib/supabaseClient.ts`**

```ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// OTP-only usage, mirroring cm-app's lib/supabase.ts scope exactly — never
// used for ongoing API access. cm-server owns all session state past OTP
// verification (see lib/server/session.ts).
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

- [ ] **Step 2: Verify**

Run: `cd e:/campus-meet/cm-web && bun run lint && bun run build`
Expected: both pass.

- [ ] **Step 3: Commit**

```bash
git add lib/supabaseClient.ts
git commit -m "feat: add browser Supabase client for OTP"
```

---

### Task 4: Server cm-server fetch wrapper

**Files:**

- Create: `cm-web/lib/server/cmServer.ts`

**Interfaces:**

- Produces: `class CmServerError extends Error { status: number }`; `cmServerRequest<T>(path: string, body: unknown, options?: { supabaseToken?: string }): Promise<T>`; `handleCmServerRoute<T>(action: () => Promise<T>): Promise<NextResponse>`. Consumed by `lib/server/session.ts` (Task 5) and every route handler (Tasks 6–7).

- [ ] **Step 1: Create `cm-web/lib/server/cmServer.ts`**

```ts
import { NextResponse } from "next/server";

const CM_SERVER_URL = process.env.CM_SERVER_URL;

export class CmServerError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface CmServerRequestOptions {
  supabaseToken?: string;
}

interface CmServerEnvelope<T> {
  success: boolean;
  data?: T;
  error?: unknown;
}

// Server-only — imports next/server, so this must never be imported from a
// "use client" file. Every cm-server /auth/* call in this app goes through
// here rather than a direct browser fetch, so there's exactly one place
// that unwraps cm-server's {success,data}/{success,error} envelope and maps
// failures to a typed error.
export async function cmServerRequest<T>(
  path: string,
  body: unknown,
  options: CmServerRequestOptions = {},
): Promise<T> {
  if (!CM_SERVER_URL) {
    throw new CmServerError("Server is not configured.", 500);
  }

  let response: Response;
  try {
    response = await fetch(`${CM_SERVER_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(options.supabaseToken
          ? { Authorization: `Bearer ${options.supabaseToken}` }
          : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new CmServerError(
      "Could not reach the server. Check your connection and try again.",
      502,
    );
  }

  const json = (await response
    .json()
    .catch(() => null)) as CmServerEnvelope<T> | null;

  if (!response.ok || !json?.success) {
    const message =
      typeof json?.error === "string" ? json.error : "Request failed";
    throw new CmServerError(message, response.status || 500);
  }

  return json.data as T;
}

// Shared response-mapping wrapper for every /api/auth/* route handler —
// keeps the try/catch and error-shape mapping in one place instead of
// repeated six times.
export async function handleCmServerRoute<T>(
  action: () => Promise<T>,
): Promise<NextResponse> {
  try {
    const data = await action();
    return NextResponse.json({ success: true, data });
  } catch (err) {
    if (err instanceof CmServerError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { success: false, error: "Something went wrong." },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 2: Verify**

Run: `cd e:/campus-meet/cm-web && bun run lint && bun run build`
Expected: both pass.

- [ ] **Step 3: Commit**

```bash
git add lib/server/cmServer.ts
git commit -m "feat: add server-only cm-server fetch wrapper"
```

---

### Task 5: Session cookie helpers

**Files:**

- Create: `cm-web/lib/server/session.ts`

**Interfaces:**

- Consumes: `cmServerRequest`, `CmServerError` from `lib/server/cmServer.ts` (Task 4).
- Produces: `setSessionCookies(tokens: { accessToken: string; refreshToken: string }): Promise<void>`, `clearSessionCookies(): Promise<void>`, `getRefreshToken(): Promise<string | null>`, `getSession(): Promise<{ authenticated: boolean }>`. Consumed by route handlers (Tasks 6–7) and `app/welcome/page.tsx` (Task 10).

- [ ] **Step 1: Create `cm-web/lib/server/session.ts`**

```ts
import { cookies } from "next/headers";
import { CmServerError, cmServerRequest } from "./cmServer";

const ACCESS_TOKEN_COOKIE = "cm_at";
const REFRESH_TOKEN_COOKIE = "cm_rt";
const ACCESS_TOKEN_MAX_AGE = 60 * 10; // 10 minutes — real enforcement is the JWT's own expiry
const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export async function setSessionCookies(tokens: AuthTokens): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(
    ACCESS_TOKEN_COOKIE,
    tokens.accessToken,
    cookieOptions(ACCESS_TOKEN_MAX_AGE),
  );
  cookieStore.set(
    REFRESH_TOKEN_COOKIE,
    tokens.refreshToken,
    cookieOptions(REFRESH_TOKEN_MAX_AGE),
  );
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_TOKEN_COOKIE);
  cookieStore.delete(REFRESH_TOKEN_COOKIE);
}

export async function getRefreshToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(REFRESH_TOKEN_COOKIE)?.value ?? null;
}

// If cm_at is missing (expired or never set), attempts one silent refresh
// via cm_rt. cm-server's refresh tokens are single-use and rotate on every
// call — setSessionCookies below MUST run on every successful refresh so
// cm_rt always holds the latest rotated token. Skipping that would make the
// next refresh attempt look like replay of an already-used token, which
// cm-server treats as theft and revokes the whole session family (see
// Global Constraints in the plan this belongs to).
export async function getSession(): Promise<{ authenticated: boolean }> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  if (accessToken) return { authenticated: true };

  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) return { authenticated: false };

  try {
    const tokens = await cmServerRequest<AuthTokens>("/auth/refresh", {
      refreshToken,
    });
    await setSessionCookies(tokens);
    return { authenticated: true };
  } catch (err) {
    if (err instanceof CmServerError) await clearSessionCookies();
    return { authenticated: false };
  }
}
```

- [ ] **Step 2: Verify**

Run: `cd e:/campus-meet/cm-web && bun run lint && bun run build`
Expected: both pass.

- [ ] **Step 3: Commit**

```bash
git add lib/server/session.ts
git commit -m "feat: add httpOnly session cookie helpers with refresh rotation"
```

---

### Task 6: Route handlers — check-email, login, session, logout

**Files:**

- Create: `cm-web/app/api/auth/check-email/route.ts`
- Create: `cm-web/app/api/auth/login/route.ts`
- Create: `cm-web/app/api/auth/session/route.ts`
- Create: `cm-web/app/api/auth/logout/route.ts`

**Interfaces:**

- Consumes: `cmServerRequest`, `handleCmServerRoute` (Task 4); `setSessionCookies`, `clearSessionCookies`, `getRefreshToken`, `getSession` (Task 5).
- Produces: `POST /api/auth/check-email`, `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/logout` — all consumed by `hooks/useAuth.tsx` (Task 8).

- [ ] **Step 1: Create `cm-web/app/api/auth/check-email/route.ts`**

```ts
import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";

interface CheckEmailResult {
  exists: boolean;
  blocked: boolean;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : null;
  if (!email) {
    return NextResponse.json(
      { success: false, error: "Email is required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(() =>
    cmServerRequest<CheckEmailResult>("/auth/check-email", { email }),
  );
}
```

- [ ] **Step 2: Create `cm-web/app/api/auth/login/route.ts`**

```ts
import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";
import { setSessionCookies } from "@/lib/server/session";

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : null;
  const password = typeof body?.password === "string" ? body.password : null;
  if (!email || !password) {
    return NextResponse.json(
      { success: false, error: "Email and password are required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(async () => {
    const tokens = await cmServerRequest<AuthTokens>("/auth/login", {
      email,
      password,
    });
    await setSessionCookies(tokens);
    return { loggedIn: true };
  });
}
```

- [ ] **Step 3: Create `cm-web/app/api/auth/session/route.ts`**

```ts
import { NextResponse } from "next/server";
import { getSession } from "@/lib/server/session";

export async function GET() {
  const session = await getSession();
  return NextResponse.json(session);
}
```

- [ ] **Step 4: Create `cm-web/app/api/auth/logout/route.ts`**

```ts
import { NextResponse } from "next/server";
import { cmServerRequest } from "@/lib/server/cmServer";
import { clearSessionCookies, getRefreshToken } from "@/lib/server/session";

export async function POST() {
  const refreshToken = await getRefreshToken();
  if (refreshToken) {
    try {
      await cmServerRequest("/auth/logout", { refreshToken });
    } catch {
      // Best-effort server-side revocation, mirrors cm-app's logout() — the
      // cookies are cleared below regardless of whether this call succeeds.
    }
  }
  await clearSessionCookies();
  return NextResponse.json({ success: true, data: { loggedOut: true } });
}
```

- [ ] **Step 5: Verify with a running cm-server**

Run: `cd e:/campus-meet/cm-web && bun run dev` (in one terminal), and in another:

```bash
curl -i -X POST http://localhost:3000/api/auth/check-email \
  -H "Content-Type: application/json" \
  -d '{"email":"nonexistent@christuniversity.in"}'
```

Expected: `200`, body `{"success":true,"data":{"exists":false,"blocked":false}}` (assuming cm-server is running at the `CM_SERVER_URL` in `.env.local` and that email genuinely doesn't exist yet).

```bash
curl -i -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"wrong@christuniversity.in","password":"wrong"}'
```

Expected: a `4xx` status with `{"success":false,"error":"..."}` and **no** `Set-Cookie` header (login must have actually failed against cm-server for this check to be meaningful).

```bash
curl -i http://localhost:3000/api/auth/session
```

Expected: `200`, `{"authenticated":false}` (no cookies sent).

```bash
curl -i -X POST http://localhost:3000/api/auth/logout
```

Expected: `200`, `{"success":true,"data":{"loggedOut":true}}`.

Run: `bun run lint && bun run build` — both must also pass.

- [ ] **Step 6: Commit**

```bash
git add app/api/auth/check-email app/api/auth/login app/api/auth/session app/api/auth/logout
git commit -m "feat: add check-email, login, session, and logout auth routes"
```

---

### Task 7: Route handlers — signup-complete, age-block, password-reset-complete

**Files:**

- Create: `cm-web/app/api/auth/signup-complete/route.ts`
- Create: `cm-web/app/api/auth/age-block/route.ts`
- Create: `cm-web/app/api/auth/password-reset-complete/route.ts`

**Interfaces:**

- Consumes: `cmServerRequest`, `handleCmServerRoute` (Task 4); `setSessionCookies` (Task 5).
- Produces: `POST /api/auth/signup-complete`, `POST /api/auth/age-block`, `POST /api/auth/password-reset-complete` — all expect an `Authorization: Bearer <supabase access token>` header, forwarded to cm-server. Consumed by `hooks/useAuth.tsx` (Task 8).

- [ ] **Step 1: Create `cm-web/app/api/auth/signup-complete/route.ts`**

```ts
import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";
import { setSessionCookies } from "@/lib/server/session";

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function POST(request: Request) {
  const supabaseToken =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : null;
  const password = typeof body?.password === "string" ? body.password : null;

  if (!supabaseToken) {
    return NextResponse.json(
      {
        success: false,
        error: "Your verification session expired. Please start again.",
      },
      { status: 401 },
    );
  }
  if (!email || !password) {
    return NextResponse.json(
      { success: false, error: "Email and password are required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(async () => {
    const tokens = await cmServerRequest<AuthTokens>(
      "/auth/signup/complete",
      { email, password },
      { supabaseToken },
    );
    await setSessionCookies(tokens);
    return { loggedIn: true };
  });
}
```

- [ ] **Step 2: Create `cm-web/app/api/auth/age-block/route.ts`**

```ts
import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";

interface AgeBlockResult {
  blocked: boolean;
}

export async function POST(request: Request) {
  const supabaseToken =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : null;
  const dateOfBirth =
    typeof body?.dateOfBirth === "string" ? body.dateOfBirth : null;

  if (!supabaseToken) {
    return NextResponse.json(
      {
        success: false,
        error: "Your verification session expired. Please start again.",
      },
      { status: 401 },
    );
  }
  if (!email || !dateOfBirth) {
    return NextResponse.json(
      { success: false, error: "Email and date of birth are required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(() =>
    cmServerRequest<AgeBlockResult>(
      "/auth/age-block",
      { email, dateOfBirth },
      { supabaseToken },
    ),
  );
}
```

- [ ] **Step 3: Create `cm-web/app/api/auth/password-reset-complete/route.ts`**

```ts
import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";
import { setSessionCookies } from "@/lib/server/session";

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function POST(request: Request) {
  const supabaseToken =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : null;

  if (!supabaseToken) {
    return NextResponse.json(
      {
        success: false,
        error: "Your verification session expired. Please start again.",
      },
      { status: 401 },
    );
  }
  if (!password) {
    return NextResponse.json(
      { success: false, error: "Password is required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(async () => {
    const tokens = await cmServerRequest<AuthTokens>(
      "/auth/password-reset/complete",
      { password },
      { supabaseToken },
    );
    await setSessionCookies(tokens);
    return { loggedIn: true };
  });
}
```

- [ ] **Step 4: Verify**

Run: `bun run lint && bun run build` — must pass.

```bash
curl -i -X POST http://localhost:3000/api/auth/signup-complete \
  -H "Content-Type: application/json" \
  -d '{"email":"a@christuniversity.in","password":"x"}'
```

Expected: `401` with `{"success":false,"error":"Your verification session expired. Please start again."}` (no `Authorization` header was sent, so this must fail without ever reaching cm-server).

Full happy-path testing of these three (which need a real Supabase access token from a completed OTP verify) happens in Tasks 12–14 once the wizard can actually produce one.

- [ ] **Step 5: Commit**

```bash
git add app/api/auth/signup-complete app/api/auth/age-block app/api/auth/password-reset-complete
git commit -m "feat: add signup-complete, age-block, and password-reset-complete routes"
```

---

### Task 8: Client auth hook + AuthProvider

**Files:**

- Create: `cm-web/hooks/useAuth.tsx`
- Modify: `cm-web/app/layout.tsx`

**Interfaces:**

- Consumes: `supabase` (Task 3); `isAllowedEmail` (Task 2); `rateLimitMessage`, `verifyOtpErrorMessage` (Task 2); `/api/auth/*` routes (Tasks 6–7).
- Produces: `AuthProvider` (React component), `useAuth(): AuthContextValue` where

  ```ts
  interface AuthContextValue {
    isAuthenticated: boolean;
    loading: boolean;
    checkEmail: (
      email: string,
    ) => Promise<{ exists: boolean; blocked: boolean; error: string | null }>;
    sendOtp: (email: string) => Promise<string | null>;
    verifyOtp: (email: string, token: string) => Promise<string | null>;
    clearOtpSession: () => Promise<void>;
    recordUnderageSignup: (
      email: string,
      dateOfBirth: string,
    ) => Promise<string | null>;
    completeSignup: (email: string, password: string) => Promise<string | null>;
    login: (email: string, password: string) => Promise<string | null>;
    requestPasswordReset: (email: string) => Promise<string | null>;
    completePasswordReset: (password: string) => Promise<string | null>;
    logout: () => Promise<void>;
  }
  ```

  Consumed by every step component (Tasks 10–15).

- [ ] **Step 1: Create `cm-web/hooks/useAuth.tsx`**

```tsx
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/lib/supabaseClient";
import { isAllowedEmail } from "@/lib/allowedEmail";
import { rateLimitMessage, verifyOtpErrorMessage } from "@/lib/otpErrors";

interface CheckEmailOutcome {
  exists: boolean;
  blocked: boolean;
  error: string | null;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  loading: boolean;
  checkEmail: (email: string) => Promise<CheckEmailOutcome>;
  sendOtp: (email: string) => Promise<string | null>;
  verifyOtp: (email: string, token: string) => Promise<string | null>;
  clearOtpSession: () => Promise<void>;
  recordUnderageSignup: (
    email: string,
    dateOfBirth: string,
  ) => Promise<string | null>;
  completeSignup: (email: string, password: string) => Promise<string | null>;
  login: (email: string, password: string) => Promise<string | null>;
  requestPasswordReset: (email: string) => Promise<string | null>;
  completePasswordReset: (password: string) => Promise<string | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  isAuthenticated: false,
  loading: true,
  checkEmail: async () => ({
    exists: false,
    blocked: false,
    error: "not initialized",
  }),
  sendOtp: async () => "not initialized",
  verifyOtp: async () => "not initialized",
  clearOtpSession: async () => {},
  recordUnderageSignup: async () => "not initialized",
  completeSignup: async () => "not initialized",
  login: async () => "not initialized",
  requestPasswordReset: async () => "not initialized",
  completePasswordReset: async () => "not initialized",
  logout: async () => {},
});

async function callAuthApi<T>(
  path: string,
  body: unknown,
  supabaseToken?: string,
): Promise<{ data: T | null; error: string | null }> {
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(supabaseToken ? { Authorization: `Bearer ${supabaseToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || !json?.success) {
      return {
        data: null,
        error:
          typeof json?.error === "string"
            ? json.error
            : "Something went wrong.",
      };
    }
    return { data: json.data as T, error: null };
  } catch {
    return {
      data: null,
      error: "Could not reach the server. Check your connection and try again.",
    };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch("/api/auth/session");
        const json = await response
          .json()
          .catch(() => ({ authenticated: false }));
        setIsAuthenticated(Boolean(json?.authenticated));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const checkEmail = async (email: string): Promise<CheckEmailOutcome> => {
    if (!isAllowedEmail(email)) {
      return {
        exists: false,
        blocked: false,
        error: "Use your University email to continue.",
      };
    }
    const { data, error } = await callAuthApi<{
      exists: boolean;
      blocked: boolean;
    }>("check-email", {
      email: email.trim(),
    });
    if (error || !data) return { exists: false, blocked: false, error };
    return { exists: data.exists, blocked: data.blocked, error: null };
  };

  const sendOtp = async (email: string): Promise<string | null> => {
    if (!isAllowedEmail(email)) return "Use your University email to continue.";
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    return error ? rateLimitMessage(error) : null;
  };

  const verifyOtp = async (
    email: string,
    token: string,
  ): Promise<string | null> => {
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: "email",
    });
    return error ? verifyOtpErrorMessage(error) : null;
  };

  const clearOtpSession = async (): Promise<void> => {
    await supabase.auth.signOut();
  };

  const getSupabaseToken = async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  };

  const recordUnderageSignup = async (
    email: string,
    dateOfBirth: string,
  ): Promise<string | null> => {
    const supabaseToken = await getSupabaseToken();
    if (!supabaseToken)
      return "Your verification session expired. Please start again.";
    const { error } = await callAuthApi(
      "age-block",
      { email: email.trim(), dateOfBirth },
      supabaseToken,
    );
    if (!error) supabase.auth.signOut().catch(() => {});
    return error;
  };

  const completeSignup = async (
    email: string,
    password: string,
  ): Promise<string | null> => {
    const supabaseToken = await getSupabaseToken();
    if (!supabaseToken)
      return "Your verification session expired. Please start again.";
    const { error } = await callAuthApi(
      "signup-complete",
      { email: email.trim(), password },
      supabaseToken,
    );
    if (!error) {
      setIsAuthenticated(true);
      supabase.auth.signOut().catch(() => {});
    }
    return error;
  };

  const login = async (
    email: string,
    password: string,
  ): Promise<string | null> => {
    const { error } = await callAuthApi("login", {
      email: email.trim(),
      password,
    });
    if (!error) setIsAuthenticated(true);
    return error;
  };

  const requestPasswordReset = sendOtp;

  const completePasswordReset = async (
    password: string,
  ): Promise<string | null> => {
    const supabaseToken = await getSupabaseToken();
    if (!supabaseToken)
      return "Your verification session expired. Please start again.";
    const { error } = await callAuthApi(
      "password-reset-complete",
      { password },
      supabaseToken,
    );
    if (!error) {
      setIsAuthenticated(true);
      await supabase.auth.signOut();
    }
    return error;
  };

  const logout = async (): Promise<void> => {
    await callAuthApi("logout", {});
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        loading,
        checkEmail,
        sendOtp,
        verifyOtp,
        clearOtpSession,
        recordUnderageSignup,
        completeSignup,
        login,
        requestPasswordReset,
        completePasswordReset,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
```

- [ ] **Step 2: Wrap the root layout in `AuthProvider`**

In `cm-web/app/layout.tsx`, add the import and wrap `{children}`:

```tsx
import { AuthProvider } from "@/hooks/useAuth";
```

Change:

```tsx
<body className="min-h-full flex flex-col">{children}</body>
```

to:

```tsx
<body className="min-h-full flex flex-col">
  <AuthProvider>{children}</AuthProvider>
</body>
```

- [ ] **Step 3: Verify**

Run: `bun run lint && bun run build` — must pass. `app/layout.tsx` stays a server component; `AuthProvider` is the client boundary, which is a standard, supported Next.js pattern (a server component may render a client component and pass server-rendered children through it).

- [ ] **Step 4: Commit**

```bash
git add hooks/useAuth.tsx app/layout.tsx
git commit -m "feat: add useAuth hook and wrap root layout in AuthProvider"
```

---

### Task 9: Shared form primitives

**Files:**

- Create: `cm-web/components/auth/AuthCard.tsx`
- Create: `cm-web/components/auth/FormInput.tsx`
- Create: `cm-web/components/auth/FormButton.tsx`
- Create: `cm-web/components/auth/ErrorBanner.tsx`
- Modify: `cm-web/app/globals.css`

**Interfaces:**

- Produces: `<AuthCard eyebrow? title subtitle? onBack? children>`, `<FormInput label {...inputProps}>`, `<FormButton loading? {...buttonProps}>`, `<ErrorBanner message onDismiss>`. Consumed by `AuthFlow` and every step component (Tasks 10–15).

- [ ] **Step 1: Add danger tokens to `cm-web/app/globals.css`**

In the `:root` block, immediately after the existing `--border-strong` line, add:

```css
--danger: #c9564a;
--danger-bg: rgba(201, 86, 74, 0.14);
```

- [ ] **Step 2: Create `cm-web/components/auth/AuthCard.tsx`**

```tsx
import type { ReactNode } from "react";

interface AuthCardProps {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}

/** The centered card shell every wizard step renders inside — landing-page fern/sand background, sand-500 headline. */
export function AuthCard({
  eyebrow,
  title,
  subtitle,
  onBack,
  children,
}: AuthCardProps) {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-(--fern-800) px-6 py-16">
      <div className="w-full max-w-110 rounded-[22px] border border-(--border-subtle) bg-(--fern-700) p-[clamp(28px,4vw,44px)]">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="mb-4 text-2xl leading-none text-(--paper-dim) transition-colors hover:text-(--sand-300)"
          >
            &#8249;
          </button>
        )}
        <div className="flex flex-col gap-3">
          {eyebrow && (
            <span
              className="text-xs font-semibold tracking-[0.14em] text-(--sand-400) uppercase"
              style={{ fontFamily: "var(--font-lz-mono)" }}
            >
              {eyebrow}
            </span>
          )}
          <h1
            className="text-[clamp(32px,5vw,40px)] leading-[1.1] tracking-[-0.02em] text-(--sand-300)"
            style={{ fontFamily: "var(--font-lz-heading)" }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className="text-[15px] leading-normal text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {subtitle}
            </p>
          )}
        </div>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `cm-web/components/auth/FormInput.tsx`**

```tsx
import type { InputHTMLAttributes } from "react";

interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function FormInput({
  label,
  id,
  className = "",
  ...props
}: FormInputProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className="text-[13px] font-medium text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {label}
      </label>
      <input
        id={inputId}
        className={`h-12 rounded-xl border border-(--border-subtle) bg-(--fern-800) px-4 text-[15px] text-(--sand-300) outline-none transition-colors placeholder:text-(--smoke) focus:border-(--sand-500) ${className}`}
        style={{ fontFamily: "var(--font-lz-sans)" }}
        {...props}
      />
    </div>
  );
}
```

- [ ] **Step 4: Create `cm-web/components/auth/FormButton.tsx`**

```tsx
import type { ButtonHTMLAttributes } from "react";

interface FormButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
}

export function FormButton({
  loading = false,
  disabled,
  children,
  className = "",
  ...props
}: FormButtonProps) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className={`h-13.5 w-full rounded-full bg-(--sand-500) text-[16px] font-semibold text-(--fern-800) transition-[transform,background-color] duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-40 enabled:hover:bg-(--sand-400) enabled:active:scale-[0.98] ${className}`}
      style={{ fontFamily: "var(--font-lz-sans)" }}
      {...props}
    >
      {children}
    </button>
  );
}
```

- [ ] **Step 5: Create `cm-web/components/auth/ErrorBanner.tsx`**

```tsx
interface ErrorBannerProps {
  message: string | null;
  onDismiss: () => void;
}

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-(--danger) bg-(--danger-bg) px-4 py-3 text-[14px] text-(--sand-300)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="shrink-0 text-(--paper-dim) hover:text-(--sand-300)"
      >
        &#215;
      </button>
    </div>
  );
}
```

- [ ] **Step 6: Verify**

Run: `bun run lint && bun run build` — must pass (these are unused until Task 10, but must compile cleanly standalone).

- [ ] **Step 7: Commit**

```bash
git add components/auth/AuthCard.tsx components/auth/FormInput.tsx components/auth/FormButton.tsx components/auth/ErrorBanner.tsx app/globals.css
git commit -m "feat: add shared auth form primitives"
```

---

### Task 10: AuthFlow shell, step stubs, /login, /welcome, Nav link

**Files:**

- Create: `cm-web/components/auth/AuthFlow.tsx`
- Create: `cm-web/components/auth/steps/EntryStep.tsx` (stub — replaced fully in Task 11)
- Create: `cm-web/components/auth/steps/VerifyStep.tsx` (stub — replaced fully in Task 12)
- Create: `cm-web/components/auth/steps/VerifyAgeStep.tsx` (stub — replaced fully in Task 13)
- Create: `cm-web/components/auth/steps/CreatePasswordStep.tsx` (stub — replaced fully in Task 14)
- Create: `cm-web/components/auth/steps/ResetPasswordStep.tsx` (stub — replaced fully in Task 15)
- Create: `cm-web/components/auth/steps/RestrictedStep.tsx` (stub — replaced fully in Task 11)
- Create: `cm-web/app/login/page.tsx`
- Create: `cm-web/app/welcome/page.tsx`
- Modify: `cm-web/components/landing/Nav.tsx`

**Interfaces:**

- Consumes: `AuthCard`, `ErrorBanner` (Task 9); `getSession` (Task 5).
- Produces:

  ```ts
  type AuthMode = "signup" | "login";
  type AuthStepName =
    | "entry"
    | "verify"
    | "verify-age"
    | "create-password"
    | "reset-password"
    | "restricted";
  interface WizardState {
    mode: AuthMode;
    step: AuthStepName;
    email: string;
    dateOfBirth: string;
    resetMode: boolean;
  }
  interface StepProps {
    state: WizardState;
    update: (patch: Partial<WizardState>) => void;
    error: string | null;
    setError: (error: string | null) => void;
    finish: () => void;
  }
  ```

  `StepProps` is the exact prop shape every step component in Tasks 11–15 receives.

- [ ] **Step 1: Create the five stub step files**

`cm-web/components/auth/steps/VerifyStep.tsx`:

```tsx
import type { StepProps } from "../AuthFlow";

export function VerifyStep({ state }: StepProps) {
  return (
    <p
      className="text-[15px] text-(--paper-dim)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      OTP verification for {state.email || "your email"} is coming in a later
      step.
    </p>
  );
}
```

`cm-web/components/auth/steps/VerifyAgeStep.tsx`:

```tsx
import type { StepProps } from "../AuthFlow";

export function VerifyAgeStep(_props: StepProps) {
  return (
    <p
      className="text-[15px] text-(--paper-dim)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      The age check is coming in a later step.
    </p>
  );
}
```

`cm-web/components/auth/steps/CreatePasswordStep.tsx`:

```tsx
import type { StepProps } from "../AuthFlow";

export function CreatePasswordStep(_props: StepProps) {
  return (
    <p
      className="text-[15px] text-(--paper-dim)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      Password creation is coming in a later step.
    </p>
  );
}
```

`cm-web/components/auth/steps/ResetPasswordStep.tsx`:

```tsx
import type { StepProps } from "../AuthFlow";

export function ResetPasswordStep(_props: StepProps) {
  return (
    <p
      className="text-[15px] text-(--paper-dim)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      Password reset is coming in a later step.
    </p>
  );
}
```

`cm-web/components/auth/steps/RestrictedStep.tsx`:

```tsx
export function RestrictedStep() {
  return (
    <p
      className="text-[15px] text-(--paper-dim)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      Restricted screen coming in a later step.
    </p>
  );
}
```

`cm-web/components/auth/steps/EntryStep.tsx` (mode toggle only for now):

```tsx
import type { StepProps } from "../AuthFlow";

export function EntryStep({ state, update }: StepProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2 rounded-full bg-(--fern-800) p-1">
        <button
          type="button"
          onClick={() => update({ mode: "signup" })}
          className={`h-10 flex-1 rounded-full text-[14px] font-medium transition-colors ${
            state.mode === "signup"
              ? "bg-(--sand-500) text-(--fern-800)"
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
              ? "bg-(--sand-500) text-(--fern-800)"
              : "text-(--paper-dim)"
          }`}
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Log in
        </button>
      </div>
      <p
        className="text-[15px] text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {state.mode === "signup"
          ? "Signup form coming in a later step."
          : "Login form coming in a later step."}
      </p>
    </div>
  );
}
```

- [ ] **Step 2: Create `cm-web/components/auth/AuthFlow.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthCard } from "./AuthCard";
import { ErrorBanner } from "./ErrorBanner";
import { EntryStep } from "./steps/EntryStep";
import { VerifyStep } from "./steps/VerifyStep";
import { VerifyAgeStep } from "./steps/VerifyAgeStep";
import { CreatePasswordStep } from "./steps/CreatePasswordStep";
import { ResetPasswordStep } from "./steps/ResetPasswordStep";
import { RestrictedStep } from "./steps/RestrictedStep";

export type AuthMode = "signup" | "login";
export type AuthStepName =
  | "entry"
  | "verify"
  | "verify-age"
  | "create-password"
  | "reset-password"
  | "restricted";

export interface WizardState {
  mode: AuthMode;
  step: AuthStepName;
  email: string;
  dateOfBirth: string;
  resetMode: boolean;
}

export interface StepProps {
  state: WizardState;
  update: (patch: Partial<WizardState>) => void;
  error: string | null;
  setError: (error: string | null) => void;
  finish: () => void;
}

const INITIAL_STATE: WizardState = {
  mode: "signup",
  step: "entry",
  email: "",
  dateOfBirth: "",
  resetMode: false,
};

function previousStep(state: WizardState): AuthStepName | null {
  switch (state.step) {
    case "verify":
      return "entry";
    case "verify-age":
      return "verify";
    case "create-password":
      return "verify-age";
    case "reset-password":
      return "verify";
    default:
      return null;
  }
}

const STEP_EYEBROW: Record<AuthStepName, string> = {
  entry: "Welcome",
  verify: "Check your inbox",
  "verify-age": "Almost there",
  "create-password": "Almost there",
  "reset-password": "Almost there",
  restricted: "",
};

function stepTitle(state: WizardState): string {
  if (state.step === "entry")
    return state.mode === "signup" ? "Your campus email." : "Log back in.";
  if (state.step === "verify") return "Check your inbox.";
  if (state.step === "verify-age") return "How old are you?";
  if (state.step === "create-password") return "Create a password.";
  if (state.step === "reset-password") return "Set a new password.";
  return "You must be 18 to use Laazo.";
}

export function AuthFlow() {
  const router = useRouter();
  const [state, setState] = useState<WizardState>(INITIAL_STATE);
  const [error, setError] = useState<string | null>(null);

  const update = (patch: Partial<WizardState>) => {
    setError(null);
    setState((prev) => ({ ...prev, ...patch }));
  };

  const finish = () => router.push("/welcome");

  const back = previousStep(state);
  const stepProps: StepProps = { state, update, error, setError, finish };

  return (
    <AuthCard
      eyebrow={STEP_EYEBROW[state.step]}
      title={stepTitle(state)}
      onBack={back ? () => update({ step: back }) : undefined}
    >
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {state.step === "entry" && <EntryStep {...stepProps} />}
      {state.step === "verify" && <VerifyStep {...stepProps} />}
      {state.step === "verify-age" && <VerifyAgeStep {...stepProps} />}
      {state.step === "create-password" && (
        <CreatePasswordStep {...stepProps} />
      )}
      {state.step === "reset-password" && <ResetPasswordStep {...stepProps} />}
      {state.step === "restricted" && <RestrictedStep />}
    </AuthCard>
  );
}
```

- [ ] **Step 3: Create `cm-web/app/login/page.tsx`**

```tsx
import type { Metadata } from "next";
import { AuthFlow } from "@/components/auth/AuthFlow";

export const metadata: Metadata = {
  title: "Log in or sign up — laazo.",
  description: "Verify your university email to join laazo.",
};

export default function LoginPage() {
  return <AuthFlow />;
}
```

- [ ] **Step 4: Create `cm-web/app/welcome/page.tsx`**

```tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/server/session";

export const metadata: Metadata = {
  title: "Welcome — laazo.",
};

export default async function WelcomePage() {
  const session = await getSession();
  if (!session.authenticated) redirect("/login");

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-(--fern-800) px-6 text-center">
      <div>
        <h1
          className="text-[clamp(32px,5vw,44px)] text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          You&rsquo;re in.
        </h1>
        <p
          className="mt-3 text-[15px] text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          The rest of laazo is coming soon.
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Point the Nav's Login/Signup button at `/login`**

In `cm-web/components/landing/Nav.tsx`, change:

```tsx
<PillButton href="#download">Login/Signup</PillButton>
```

to:

```tsx
<PillButton href="/login">Login/Signup</PillButton>
```

- [ ] **Step 6: Verify in a browser**

Run: `bun run dev`, then:

1. Visit `http://localhost:3000/` — the nav's "Login/Signup" button now links to `/login`.
2. Visit `/login` — the card renders with "Sign up" active by default and the toggle switches to "Log in", changing both the toggle highlight and the headline ("Your campus email." ↔ "Log back in.").
3. Visit `/welcome` directly (logged out) — redirects to `/login`.

Run: `bun run lint && bun run build` — must pass.

- [ ] **Step 7: Commit**

```bash
git add components/auth/AuthFlow.tsx components/auth/steps app/login/page.tsx app/welcome/page.tsx components/landing/Nav.tsx
git commit -m "feat: add auth wizard shell, placeholder welcome page, and nav link"
```

---

### Task 11: EntryStep (full) + RestrictedStep (full)

**Milestone:** login works end-to-end against a real cm-server account; blocked-email signup routes to the restricted dead end.

**Files:**

- Modify: `cm-web/components/auth/steps/EntryStep.tsx` (replace stub content entirely)
- Modify: `cm-web/components/auth/steps/RestrictedStep.tsx` (replace stub content entirely)

**Interfaces:**

- Consumes: `useAuth()` (Task 8) — `checkEmail`, `login`; `FormInput`, `FormButton` (Task 9); `StepProps` (Task 10).

- [ ] **Step 1: Replace `cm-web/components/auth/steps/EntryStep.tsx`**

```tsx
"use client";

import { useState, type FormEvent } from "react";
import { FormButton } from "../FormButton";
import { FormInput } from "../FormInput";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function EntryStep({ state, update, setError, finish }: StepProps) {
  const { checkEmail, login } = useAuth();
  const [email, setEmail] = useState(state.email);
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2 rounded-full bg-(--fern-800) p-1">
        <button
          type="button"
          onClick={() => update({ mode: "signup" })}
          className={`h-10 flex-1 rounded-full text-[14px] font-medium transition-colors ${
            state.mode === "signup"
              ? "bg-(--sand-500) text-(--fern-800)"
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
              ? "bg-(--sand-500) text-(--fern-800)"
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
```

- [ ] **Step 2: Replace `cm-web/components/auth/steps/RestrictedStep.tsx`**

```tsx
const SUPPORT_EMAIL = "info@laazo.online";

export function RestrictedStep() {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <p
        className="text-[15px] leading-normal text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        You won&rsquo;t be able to sign up. Laazo is for university students 18
        and older only.
      </p>
      <a
        href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Age restriction - Laazo")}`}
        className="text-[14px] font-medium text-(--sand-400) hover:text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        Think this was a mistake? Contact support
      </a>
    </div>
  );
}
```

- [ ] **Step 3: Verify in a browser**

With cm-server running and `.env.local` pointed at it:

1. Go to `/login`, switch to "Log in", enter a real existing account's credentials → redirects to `/welcome` showing "You're in."
2. Enter a wrong password for that same account → inline error banner shows cm-server's rejection message, stays on the page.
3. Switch to "Sign up", enter that same existing account's email, accept terms, submit → automatically flips to "Log in" mode with the email prefilled and the "already registered" note shown.
4. If you have (or can create via cm-server directly) a `blocked_signups` row for a test email, entering it on signup routes straight to the restricted screen with the "Contact support" mailto link — no OTP step in between.

Run: `bun run lint && bun run build` — must pass.

- [ ] **Step 4: Commit**

```bash
git add components/auth/steps/EntryStep.tsx components/auth/steps/RestrictedStep.tsx
git commit -m "feat: implement full entry step (signup/login) and restricted dead end"
```

---

### Task 12: OtpInput + VerifyStep (full)

**Milestone:** OTP verification works for a genuinely new signup email.

**Files:**

- Create: `cm-web/components/auth/OtpInput.tsx`
- Modify: `cm-web/components/auth/steps/VerifyStep.tsx` (replace stub content entirely)

**Interfaces:**

- Produces: `<OtpInput length value onChange disabled?>`.
- Consumes: `useAuth()` (Task 8) — `sendOtp`, `verifyOtp`; `FormButton` (Task 9); `StepProps` (Task 10).

- [ ] **Step 1: Create `cm-web/components/auth/OtpInput.tsx`**

```tsx
"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

interface OtpInputProps {
  length: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function OtpInput({ length, value, onChange, disabled }: OtpInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const setDigit = (index: number, digit: string) => {
    const chars = value.split("");
    chars[index] = digit;
    onChange(chars.join("").slice(0, length));
  };

  const handleChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    setDigit(index, digit);
    if (digit && index < length - 1) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (
    index: number,
    event: KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, length);
    onChange(pasted);
    inputRefs.current[Math.min(pasted.length, length - 1)]?.focus();
  };

  return (
    <div className="flex justify-between gap-2">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digit}
          disabled={disabled}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          className="h-14 w-11 rounded-xl border border-(--border-subtle) bg-(--fern-800) text-center text-[22px] text-(--sand-300) outline-none focus:border-(--sand-500)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        />
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Replace `cm-web/components/auth/steps/VerifyStep.tsx`**

```tsx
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
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN);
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
      await clearOtpSession();
      const error = await sendOtp(state.email);
      if (error) setError(error);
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
    setSubmitting(false);
    if (error) {
      setError(error);
      setCode("");
      return;
    }
    update({ step: state.resetMode ? "reset-password" : "verify-age" });
  };

  useEffect(() => {
    if (code.length === CODE_LENGTH && !submitting) handleVerify(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const handleResend = async () => {
    if (cooldown > 0) return;
    setResending(true);
    const error = await sendOtp(state.email);
    setResending(false);
    if (error) {
      setError(error);
      return;
    }
    setCooldown(RESEND_COOLDOWN);
  };

  return (
    <div className="flex flex-col gap-6">
      <p
        className="text-[15px] leading-normal text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        We sent a 6-digit code to{" "}
        <span className="text-(--sand-300)">{state.email}</span>.
      </p>
      <OtpInput
        length={CODE_LENGTH}
        value={code}
        onChange={setCode}
        disabled={submitting}
      />
      <div
        className="flex items-center gap-2 text-[13px]"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        <span className="text-(--paper-dim)">Didn&rsquo;t get it?</span>
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="font-medium text-(--sand-400) hover:enabled:text-(--sand-300) disabled:text-(--smoke)"
        >
          {resending
            ? "Sending…"
            : cooldown > 0
              ? `Resend in ${cooldown}s`
              : "Resend code"}
        </button>
      </div>
      <FormButton
        type="button"
        onClick={() => handleVerify(code)}
        disabled={code.length < CODE_LENGTH || submitting}
      >
        {submitting ? "Verifying…" : "Verify"}
      </FormButton>
    </div>
  );
}
```

- [ ] **Step 4: Verify in a browser (needs real Supabase env vars in `.env.local`)**

1. Go to `/login`, "Sign up", enter a genuinely new university email, accept terms, submit → lands on the OTP screen, and a real email with a 6-digit code arrives at that address.
2. Enter the wrong code → inline error ("That code is incorrect or has expired...") and the boxes clear.
3. Enter the correct code → auto-submits on the 6th digit, advances to the (still-stubbed) age step.
4. Click "Resend code" before the 30s cooldown elapses → button stays disabled showing the countdown; after it hits 0, clicking sends a new code and resets the cooldown.

Run: `bun run lint && bun run build` — must pass.

- [ ] **Step 5: Commit**

```bash
git add components/auth/OtpInput.tsx components/auth/steps/VerifyStep.tsx
git commit -m "feat: implement OTP verification step"
```

---

### Task 13: AgeConfirmDialog + VerifyAgeStep (full)

**Milestone:** the post-OTP age gate works, including the permanent under-18 restriction.

**Files:**

- Create: `cm-web/components/auth/AgeConfirmDialog.tsx`
- Modify: `cm-web/components/auth/steps/VerifyAgeStep.tsx` (replace stub content entirely)

**Interfaces:**

- Produces: `<AgeConfirmDialog open age confirming onConfirm onDismiss>`.
- Consumes: `useAuth()` (Task 8) — `recordUnderageSignup`; `isValidDobString`, `calculateAgeFromDob`, `getMinDobIso`, `getMaxDobIso` (Task 2); `FormButton` (Task 9); `StepProps` (Task 10).

- [ ] **Step 1: Create `cm-web/components/auth/AgeConfirmDialog.tsx`**

```tsx
interface AgeConfirmDialogProps {
  open: boolean;
  age: number;
  confirming: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

// Same copy for every age, never mentioning 18 or any threshold — matches
// cm-app's AgeConfirmModal. What "Continue" actually does is decided by the
// caller (VerifyAgeStep), based on the age just confirmed.
export function AgeConfirmDialog({
  open,
  age,
  confirming,
  onConfirm,
  onDismiss,
}: AgeConfirmDialogProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-6">
      <div className="w-full max-w-95 rounded-[20px] border border-(--border-subtle) bg-(--fern-700) p-7 text-center">
        <p
          className="text-[20px] text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          You are {age} years old.
        </p>
        <p
          className="mt-3 text-[14px] leading-normal text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Think that&rsquo;s a mistake? This can&rsquo;t be changed later.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            className="h-12 rounded-full bg-(--sand-500) text-[15px] font-semibold text-(--fern-800) disabled:opacity-40"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {confirming ? "Please wait…" : "Continue"}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            disabled={confirming}
            className="h-12 rounded-full text-[15px] font-medium text-(--paper-dim) disabled:opacity-40"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Recheck
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Replace `cm-web/components/auth/steps/VerifyAgeStep.tsx`**

```tsx
"use client";

import { useState } from "react";
import { AgeConfirmDialog } from "../AgeConfirmDialog";
import { FormButton } from "../FormButton";
import {
  calculateAgeFromDob,
  getMaxDobIso,
  getMinDobIso,
  isValidDobString,
} from "@/lib/dob";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function VerifyAgeStep({ state, update, setError }: StepProps) {
  const { recordUnderageSignup } = useAuth();
  const [dateOfBirth, setDateOfBirth] = useState(state.dateOfBirth);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isValid = isValidDobString(dateOfBirth);
  const age = isValid ? calculateAgeFromDob(dateOfBirth) : null;

  const handleConfirm = async () => {
    if (age === null) return;

    if (age >= 18) {
      setConfirmOpen(false);
      update({ dateOfBirth, step: "create-password" });
      return;
    }

    setSubmitting(true);
    const error = await recordUnderageSignup(state.email, dateOfBirth);
    setSubmitting(false);
    if (error) {
      setError(error);
      return;
    }
    setConfirmOpen(false);
    update({ step: "restricted" });
  };

  return (
    <div className="flex flex-col gap-6">
      <p
        className="text-[15px] leading-normal text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        This can&rsquo;t be changed later, so make sure it&rsquo;s right.
      </p>
      <input
        type="date"
        value={dateOfBirth}
        min={getMinDobIso()}
        max={getMaxDobIso()}
        onChange={(event) => setDateOfBirth(event.target.value)}
        className="h-12 rounded-xl border border-(--border-subtle) bg-(--fern-800) px-4 text-[15px] text-(--sand-300) outline-none focus:border-(--sand-500)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      />
      <FormButton
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={!isValid}
      >
        Continue
      </FormButton>
      <AgeConfirmDialog
        open={confirmOpen}
        age={age ?? 0}
        confirming={submitting}
        onConfirm={handleConfirm}
        onDismiss={() => setConfirmOpen(false)}
      />
    </div>
  );
}
```

- [ ] **Step 3: Verify in a browser**

Repeat the signup flow from Task 12 through OTP verification, then:

1. Pick a date of birth that makes the user 18+ → confirm dialog shows the right age → "Continue" advances to the (still-stubbed) password step.
2. Restart signup with a fresh email, pick a date under 18, click "Continue" on the dialog → routes to the (Task 11) restricted screen; re-attempting signup with that same email afterward should hit `checkEmail`'s `blocked: true` branch and skip straight to restricted again (verifies cm-server's `blocked_signups` row was actually recorded).
3. Click "Recheck" on the dialog → closes it and returns to the date field without submitting anything.

Run: `bun run lint && bun run build` — must pass.

- [ ] **Step 4: Commit**

```bash
git add components/auth/AgeConfirmDialog.tsx components/auth/steps/VerifyAgeStep.tsx
git commit -m "feat: implement age gate step with permanent under-18 restriction"
```

---

### Task 14: PasswordFields + CreatePasswordStep (full)

**Milestone:** full signup end-to-end — a brand-new account is created and lands on `/welcome`.

**Files:**

- Create: `cm-web/components/auth/PasswordFields.tsx`
- Modify: `cm-web/components/auth/steps/CreatePasswordStep.tsx` (replace stub content entirely)

**Interfaces:**

- Produces: `<PasswordFields submitLabel onSubmit onSuccess onError>`.
- Consumes: `validatePassword` (Task 2); `useAuth()` (Task 8) — `completeSignup`; `FormInput`, `FormButton` (Task 9); `StepProps` (Task 10).

- [ ] **Step 1: Create `cm-web/components/auth/PasswordFields.tsx`**

```tsx
"use client";

import { useState, type FormEvent } from "react";
import { FormButton } from "./FormButton";
import { FormInput } from "./FormInput";
import { validatePassword } from "@/lib/passwordValidation";

interface PasswordFieldsProps {
  submitLabel: string;
  onSubmit: (password: string) => Promise<string | null>;
  onSuccess: () => void;
  onError: (error: string) => void;
}

// Shared by CreatePasswordStep (signup) and ResetPasswordStep (forgot
// password) — same password + confirm shape, different onSubmit/onSuccess.
export function PasswordFields({
  submitLabel,
  onSubmit,
  onSuccess,
  onError,
}: PasswordFieldsProps) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const strengthError = validatePassword(password);
    if (strengthError) {
      onError(strengthError);
      return;
    }
    if (password !== confirm) {
      onError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    const error = await onSubmit(password);
    setSubmitting(false);
    if (error) {
      onError(error);
      return;
    }
    onSuccess();
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
      <FormInput
        label="Password"
        type="password"
        placeholder="At least 8 characters"
        autoCapitalize="none"
        autoCorrect="off"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={submitting}
        required
      />
      <FormInput
        label="Confirm password"
        type="password"
        placeholder="Re-enter your password"
        autoCapitalize="none"
        autoCorrect="off"
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        disabled={submitting}
        required
      />
      <FormButton
        disabled={submitting || password.length < 8 || confirm.length < 8}
      >
        {submitting ? "Saving…" : submitLabel}
      </FormButton>
    </form>
  );
}
```

- [ ] **Step 2: Replace `cm-web/components/auth/steps/CreatePasswordStep.tsx`**

```tsx
import { PasswordFields } from "../PasswordFields";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function CreatePasswordStep({ state, setError, finish }: StepProps) {
  const { completeSignup } = useAuth();

  return (
    <PasswordFields
      submitLabel="Continue"
      onSubmit={(password) => completeSignup(state.email, password)}
      onSuccess={finish}
      onError={setError}
    />
  );
}
```

- [ ] **Step 3: Verify in a browser**

Complete the full signup flow (new email → OTP → 18+ date of birth → password):

1. Enter a password missing a required character class (e.g. `password1`, no uppercase/special char) → inline validation error, no network call made.
2. Enter mismatched password/confirm → "Passwords do not match." error.
3. Enter a valid, matching password → redirects to `/welcome` showing "You're in."
4. Open browser dev tools → Application → Cookies and confirm `cm_at`/`cm_rt` are present, marked `HttpOnly`, and their value is never visible in any Network tab response body for `/api/auth/signup-complete` (only `{"success":true,"data":{"loggedIn":true}}`).
5. Refresh `/welcome` — session persists (cookie-based), still shows "You're in." rather than redirecting to `/login`.

Run: `bun run lint && bun run build` — must pass.

- [ ] **Step 4: Commit**

```bash
git add components/auth/PasswordFields.tsx components/auth/steps/CreatePasswordStep.tsx
git commit -m "feat: implement password creation step, completing the signup flow"
```

---

### Task 15: ResetPasswordStep (full) + forgot-password wiring

**Milestone:** full password-reset flow works end-to-end.

**Files:**

- Modify: `cm-web/components/auth/steps/ResetPasswordStep.tsx` (replace stub content entirely)
- Modify: `cm-web/components/auth/steps/EntryStep.tsx` (add "Forgot password?" to the login form)

**Interfaces:**

- Consumes: `PasswordFields` (Task 14); `useAuth()` (Task 8) — `completePasswordReset`, `requestPasswordReset`; `StepProps` (Task 10).

- [ ] **Step 1: Replace `cm-web/components/auth/steps/ResetPasswordStep.tsx`**

```tsx
import { PasswordFields } from "../PasswordFields";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function ResetPasswordStep({ setError, finish }: StepProps) {
  const { completePasswordReset } = useAuth();

  return (
    <PasswordFields
      submitLabel="Save password"
      onSubmit={completePasswordReset}
      onSuccess={finish}
      onError={setError}
    />
  );
}
```

- [ ] **Step 2: Add "Forgot password?" to `cm-web/components/auth/steps/EntryStep.tsx`**

Add `requestPasswordReset` to the `useAuth()` destructure:

```tsx
const { checkEmail, login, requestPasswordReset } = useAuth();
```

Add a `resetting` state alongside the existing `submitting` state:

```tsx
const [resetting, setResetting] = useState(false);
```

Add this handler alongside `handleLoginSubmit`:

```tsx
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
```

In the login `<form>` branch, insert a button between the password `FormInput` and the `FormButton`:

```tsx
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
          <FormButton disabled={submitting || email.length < 5 || password.length < 1}>
            {submitting ? "Logging in…" : "Log in"}
          </FormButton>
```

- [ ] **Step 3: Verify in a browser**

1. Go to `/login`, "Log in" mode, enter an existing account's email, click "Forgot password?" → sends a real OTP email and advances straight to the verify step (no password required at this point).
2. Enter the received code → advances directly to "Set a new password." (not the age gate — confirms `resetMode` correctly branches `VerifyStep`'s destination).
3. Enter a new valid password (twice) → redirects to `/welcome`.
4. Log out (call `POST /api/auth/logout` via curl, or wait for a manual logout UI in a future task) and log back in with the new password to confirm it actually took effect.
5. Confirm the OTP was **not** sent twice for this flow (only one email arrives) — this checks the `resetMode` guard added to `VerifyStep` in Task 12.

Run: `bun run lint && bun run build` — must pass.

- [ ] **Step 4: Commit**

```bash
git add components/auth/steps/ResetPasswordStep.tsx components/auth/steps/EntryStep.tsx
git commit -m "feat: implement password reset step and forgot-password entry point"
```

---

### Task 16: Final end-to-end verification

**Files:** none (verification only).

- [ ] **Step 1: Run the full build/lint one more time**

Run: `cd e:/campus-meet/cm-web && bun run lint && bun run build`
Expected: both pass with no errors or warnings introduced by this feature.

- [ ] **Step 2: Walk every branch against a real cm-server + Supabase project**

- [ ] Landing page → "Login/Signup" button → `/login`.
- [ ] Signup, brand-new email → OTP → 18+ date of birth → password → `/welcome`.
- [ ] Signup, brand-new email → OTP → under-18 date of birth → confirm → restricted screen; re-signing up with the same email skips straight to restricted (no OTP).
- [ ] Signup with an email that already has an account → auto-switches to Log in mode with the note shown.
- [ ] Login with correct credentials → `/welcome`.
- [ ] Login with wrong credentials → inline error, stays on page.
- [ ] Forgot password → OTP → new password → `/welcome` → old password no longer works, new one does.
- [ ] `/welcome` visited while logged out → redirects to `/login`.
- [ ] `/welcome` visited while logged in (cookie present) → shows the placeholder content, no redirect.
- [ ] Inspect cookies in dev tools at every step above that sets them: `cm_at`/`cm_rt` are `HttpOnly`, and `Secure` when running against a production build over HTTPS.
- [ ] Confirm no response body from any `/api/auth/*` call ever contains `accessToken` or `refreshToken` (only `{"loggedIn":true}`/`{"loggedOut":true}`/`{"blocked":true}`/`{"exists":...,"blocked":...}`).
- [ ] Confirm the visual style (fonts, colors, radii, button/pill shapes) matches the landing page — no stray hardcoded hex colors or unfamiliar fonts introduced.

- [ ] **Step 3: Commit (if Step 2 surfaced any fixes)**

If everything already passed with no changes, there is nothing to commit for this task. If fixes were needed, commit them with a message describing what was fixed, e.g.:

```bash
git add -A
git commit -m "fix: address issues found in end-to-end auth flow verification"
```
