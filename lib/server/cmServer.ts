import { NextResponse } from "next/server";

const CM_SERVER_URL = process.env.CM_SERVER_URL;

export class CmServerError extends Error {
  status: number;

  constructor(message: string, status: number,public code?: unknown,public details?: unknown) {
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
  code?: unknown;
  details?: unknown;
}

async function parseCmServerResponse<T>(response: Response, requireData = false): Promise<T> {
  const json = (await response
    .json()
    .catch(() => null)) as CmServerEnvelope<T> | null;
  if (!response.ok || json?.success !== true || (requireData && !("data" in json))) {
    const message =
      typeof json?.error === "string" ? json.error : "Request failed";
    throw new CmServerError(message, response.ok ? 502 : response.status || 500,json?.code,json?.details);
  }
  return json.data as T;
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
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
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

  return parseCmServerResponse<T>(response);
}

interface CmServerAuthedRequestOptions {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  accessToken: string;
  body?: unknown;
  timeoutMs?: number;
}

// The /onboarding/* (and any future non-/auth/*) counterpart to
// cmServerRequest above — authenticated with cm-server's own access token
// (a Bearer JWT) rather than a live Supabase token, and method-aware since
// onboarding has real GETs (/auth/* is POST-only). Used exclusively by
// app/api/onboarding/[...path]/route.ts's generic proxy.
export async function cmServerAuthedRequest<T>(
  path: string,
  options: CmServerAuthedRequestOptions,
): Promise<T> {
  if (!CM_SERVER_URL) {
    throw new CmServerError("Server is not configured.", 500);
  }

  let response: Response;
  try {
    response = await fetch(`${CM_SERVER_URL}${path}`, {
      method: options.method,
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? (path === "/onboarding/friends/answers" ? 60000 : 10000)),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${options.accessToken}`,
      },
      ...(["POST", "PATCH"].includes(options.method)
        ? { body: JSON.stringify(options.body ?? {}) }
        : {}),
    });
  } catch {
    throw new CmServerError(
      "Could not reach the server. Check your connection and try again.",
      502,
    );
  }

  return parseCmServerResponse<T>(response, options.method === "GET");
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
