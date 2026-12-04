"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { avatarForHandle } from "@/lib/avatars";
import { IconChat, IconStar, IconUser } from "@/components/icons";
import { useCurrentUser } from "./CurrentUserContext";

// Desktop-only persistent icon rail (lg breakpoint) — mirrors the design's
// nav rail, filled with our real destinations rather than its generic
// Chats/Matches/Archived/Saved concept, which has no equivalent in this
// product. Mobile keeps the avatar-click drawer (ProfileAvatarButton +
// LeftRail) since a persistent 74px rail doesn't fit a phone-width
// single-pane layout.
export function NavRail({ friendsCompleted }: { friendsCompleted: boolean }) {
  const me = useCurrentUser();
  const { logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isChats =
    pathname === "/matches" ||
    (pathname.startsWith("/matches/") &&
      pathname !== "/matches/profile" &&
      pathname !== "/matches/review");
  const isProfile = pathname === "/matches/profile";
  const isReview = pathname === "/matches/review";

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const itemClass = (active: boolean) =>
    `flex h-12 w-12 items-center justify-center rounded-2xl transition-colors ${
      active
        ? "bg-(--fern-700) text-(--sand-300)"
        : "text-(--smoke) hover:bg-(--fern-700)/60 hover:text-(--sand-300)"
    }`;

  return (
    <nav className="hidden h-full w-[74px] flex-none flex-col items-center border-r border-(--border-strong) bg-(--fern-900) py-4 lg:flex">
      <Link
        href="/matches"
        aria-label="laazo"
        className="mb-5.5 flex h-11 w-11 flex-none items-center justify-center rounded-full text-[22px] text-(--sand-300)"
        style={{
          fontFamily: "var(--font-display)",
          background: "linear-gradient(140deg, var(--period), #8E1F4B)",
        }}
      >
        l
      </Link>
      <div className="flex flex-1 flex-col gap-1.5">
        <Link href="/matches" aria-label="Matches" className={itemClass(isChats)}>
          <IconChat size={22} />
        </Link>
        {friendsCompleted && <Link href="/friends" aria-label="Friends" className={itemClass(false)}>F</Link>}
        <Link href="/explore" aria-label="Explore" className={itemClass(false)}>E</Link>
        <Link
          href="/matches/profile"
          aria-label="Profile"
          className={itemClass(isProfile)}
        >
          <IconUser size={22} />
        </Link>
        <Link href="/activity" aria-label="Updates" className={itemClass(false)}>U</Link>
        <Link
          href="/contact"
          aria-label="Feedback & support"
          className={itemClass(isReview)}
        >
          <IconStar size={22} />
        </Link>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        aria-label="Log out"
        title="Log out"
        className="mt-3 h-11 w-11 flex-none cursor-pointer overflow-hidden rounded-full ring-2 ring-transparent transition-all hover:ring-(--sand-400)"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarForHandle(me.displayHandle)}
          alt=""
          className="h-full w-full object-cover"
        />
      </button>
    </nav>
  );
}
