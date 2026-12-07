"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
export function WelcomeActions({ available }: { available: boolean }) {
  const { logout } = useAuth();
  const router = useRouter();
  return (
    <div className="mt-8 flex flex-wrap justify-center gap-4">
      {available && (
        <Link
          className="rounded-full bg-(--sand-500) px-8 py-3 text-(--accent-text)"
          replace href="/matches"
        >
          Continue
        </Link>
      )}
      <button
        className="rounded-full border px-6 py-3"
        onClick={() => router.refresh()}
      >
        Refresh status
      </button>
      <button
        className="rounded-full border px-6 py-3"
        onClick={() => void logout().then(() => router.replace("/login"))}
      >
        Sign out
      </button>
    </div>
  );
}
