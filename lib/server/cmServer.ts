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
        ...(options.supabaseToken ? { Authorization: `Bearer ${options.supabaseToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new CmServerError("Could not reach the server. Check your connection and try again.", 502);
  }

  const json = (await response.json().catch(() => null)) as CmServerEnvelope<T> | null;

  if (!response.ok || !json?.success) {
    const message = typeof json?.error === "string" ? json.error : "Request failed";
    throw new CmServerError(message, response.status || 500);
  }

  return json.data as T;
}

// Shared response-mapping wrapper for every /api/auth/* route handler —
// keeps the try/catch and error-shape mapping in one place instead of
// repeated six times.
export async function handleCmServerRoute<T>(action: () => Promise<T>): Promise<NextResponse> {
  try {
    const data = await action();
    return NextResponse.json({ success: true, data });
  } catch (err) {
    if (err instanceof CmServerError) {
      return NextResponse.json({ success: false, error: err.message }, { status: err.status });
    }
    return NextResponse.json({ success: false, error: "Something went wrong." }, { status: 500 });
  }
}
