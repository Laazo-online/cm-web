import Link from "next/link";
import { ModeTabs } from "../ModeTabs";
import { Wordmark } from "../landing/Wordmark";

export function NavRail({
  friendsCompleted,
  dating = true,
  activePath,
  account = "/matches/profile",
}: {
  friendsCompleted: boolean;
  dating?: boolean;
  activePath?: string;
  account?: string;
}) {
  return (
    <aside className="hidden h-full w-26 flex-none flex-col items-center overflow-y-auto border-r border-(--border-strong) bg-(--fern-900) px-3 pt-7 pb-6 lg:flex">
      <Link
        href={dating ? "/matches" : "/friends"}
        aria-label="Laazo"
        className="mb-7 flex h-12 shrink-0 items-center text-(--sand-300)"
      >
        <Wordmark className="text-[37px] leading-none tracking-tight" />
      </Link>
      <ModeTabs
        rail
        activePath={activePath}
        dating={dating}
        friends={friendsCompleted}
        account={account}
      />
    </aside>
  );
}
