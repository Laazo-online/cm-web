"use client";

import { formatHandle } from "@/lib/avatars";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentUser } from "./CurrentUserContext";

export function LeftRail({
  open,
  onClose,
  friendsCompleted,
}: {
  friendsCompleted: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const me = useCurrentUser();
  const { logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 ease-out ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`fixed left-0 top-0 z-50 flex h-full w-72 flex-col gap-1 bg-(--fern-700) p-5 shadow-xl transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-hidden={!open}
        inert={!open}
      >
        <p
          className="mb-4 truncate text-sm text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          {formatHandle(me.displayHandle)}
        </p>
        {friendsCompleted && <Link href="/friends" onClick={onClose} className="rounded-md px-3 py-2">Friends</Link>}
        <Link href="/explore" onClick={onClose} className="rounded-md px-3 py-2">Explore</Link>
        <Link
          href="/matches/profile"
          onClick={onClose}
          className="rounded-md px-3 py-2 text-left text-(--paper-dim) hover:bg-(--fern-600)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Profile
        </Link>
        <Link href="/activity" onClick={onClose} className="rounded-md px-3 py-2">Updates</Link>
        <Link
          href="/contact"
          onClick={onClose}
          className="rounded-md px-3 py-2 text-left text-(--paper-dim) hover:bg-(--fern-600)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Feedback &amp; support
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-auto rounded-md px-3 py-2 text-left text-(--danger) hover:bg-(--fern-600)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Logout
        </button>
      </div>
    </>
  );
}
