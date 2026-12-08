function hashHandle(handle: string): number {
  let h = 0;
  for (let i = 0; i < handle.length; i++) {
    h = (h * 31 + handle.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * Ported from cm-app's constants/avatars.ts — array order IS the avatar
 * mapping (see avatarForHandle below): once shipped, entries must never be
 * reordered, inserted, or removed, or every existing user's avatar
 * silently changes. Files live in public/avatars/ (see avatar-01.png
 * through avatar-30.png), served as plain static URLs on web instead of
 * cm-app's require()'d asset modules.
 */
const AVATAR_COUNT = 30;

/** Same handle always resolves to the same avatar, with no stored selection. */
export function avatarForHandle(handle: string | null | undefined): string {
  const index = hashHandle(handle ?? "laazo") % AVATAR_COUNT;
  return `/avatars/avatar-${String(index + 1).padStart(2, "0")}.png`;
}

/** Mobile display names omit numeric handle segments. */
export function formatHandle(handle: string | null | undefined): string {
  return handle?.split("-")
    .filter(part => part && !/^\d+$/.test(part))
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ") || "Someone new";
}
