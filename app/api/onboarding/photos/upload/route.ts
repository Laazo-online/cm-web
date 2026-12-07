import { NextRequest, NextResponse } from "next/server";
import { authenticatedProxy } from "@/lib/server/authenticatedProxy";
import type { PhotoUploadUrl } from "@/lib/onboarding";

export async function POST(request: NextRequest) {
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length <= 0 || length > 12 * 1024 * 1024)
    return NextResponse.json({ error: "Choose three smaller photos and try again." }, { status: 413 });

  // Allocate destinations through the existing account and onboarding guards.
  // The browser supplies JPEGs only; storage destinations come from the API.
  const allocation = await authenticatedProxy(new NextRequest(new URL(request.nextUrl.pathname, request.url), {
    headers: request.headers,
  }), "photos/upload-urls", "POST", true);
  if (!allocation.ok) return allocation;

  function reply(body: unknown, status = 200) {
    const response = NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
    for (const cookie of allocation.cookies.getAll()) response.cookies.set(cookie);
    return response;
  }
  try {
    const { data } = await allocation.json();
    const slots: PhotoUploadUrl[] = data.urls;
    const form = await request.formData();
    if (slots.length !== 3 || ![1, 2, 3].every(position => slots.some(slot => slot.position === position)))
      throw new Error("Invalid upload allocation");
    const uploads = slots.map(slot => ({ slot, photo: form.get(String(slot.position)) }));
    for (const { photo } of uploads) {
      if (!(photo instanceof Blob) || photo.type !== "image/jpeg" || !photo.size)
        return reply({ error: "Choose and crop all three photos before continuing." }, 400);
    }
    await Promise.all(uploads.map(async ({ slot, photo }) => {
      const result = await fetch(slot.uploadUrl, {
        method: "PUT", body: photo as Blob, headers: { "Content-Type": "image/jpeg" },
        redirect: "error", signal: AbortSignal.timeout(60000),
      });
      if (!result.ok) throw new Error("Storage rejected the upload");
    }));
    return reply({ photos: slots.map(({ position, s3Key }) => ({ position, s3Key })) });
  } catch {
    return reply({ error: "Could not upload your photos. Your selections are ready to retry." }, 502);
  }
}
