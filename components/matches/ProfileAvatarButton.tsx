"use client";

import { useCurrentUser } from "./CurrentUserContext";

export function ProfileAvatarButton({ onClick }: { onClick: () => void }) {
  const me = useCurrentUser();
  const initial = me.displayHandle.charAt(0).toUpperCase();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open profile menu"
      className="absolute left-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-(--sand-500) font-semibold text-(--fern-800)"
      style={{ fontFamily: "var(--font-lz-heading)" }}
    >
      {initial}
    </button>
  );
}
