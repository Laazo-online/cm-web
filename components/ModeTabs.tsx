"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CompassIcon } from "@phosphor-icons/react/dist/ssr/Compass";
import { UsersIcon } from "@phosphor-icons/react/dist/ssr/Users";
import { CalendarDotsIcon } from "@phosphor-icons/react/dist/ssr/CalendarDots";
import { HeartIcon } from "@phosphor-icons/react/dist/ssr/Heart";
import { UserIcon } from "@phosphor-icons/react/dist/ssr/User";

export function ModeTabs({
  friends,
  dating,
  account,
  rail = false,
  activePath,
}: {
  friends: boolean;
  dating: boolean;
  account: string;
  rail?: boolean;
  activePath?: string;
}) {
  const pathname = usePathname();
  const path = activePath ?? pathname;
  const tabs = [
    { href: "/explore", label: "Explore", icon: CompassIcon, visible: true },
    { href: "/friends", label: "Friends", icon: UsersIcon, visible: friends },
    { href: "/matches", label: "Dating", icon: HeartIcon, visible: dating },
    {
      href: "/weekly-event",
      label: "Event",
      icon: CalendarDotsIcon,
      visible: dating,
    },
    { href: account, label: "You", icon: UserIcon, visible: true },
  ];
  const activeHref =
    path === account
      ? account
      : tabs.find(
          (tab) =>
            tab.href !== account &&
            (tab.href === path || path.startsWith(tab.href + "/")),
        )?.href;
  return (
    <nav
      aria-label="App navigation"
      className={
        rail
          ? "flex w-full flex-col gap-3"
          : "fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-1/2 z-20 flex w-max max-w-[calc(100%-24px)] -translate-x-1/2 rounded-full bg-(--surface-elevated) p-[7px] shadow-lg lg:hidden"
      }
    >
      {tabs
        .filter((tab) => tab.visible)
        .map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            replace={href !== "/weekly-event"}
            href={href}
            aria-current={activeHref === href ? "page" : undefined}
            className={`flex ${rail ? "h-[58px] w-full gap-1.5 rounded-lg border-l-2 border-transparent hover:bg-(--surface) aria-[current=page]:border-(--accent) aria-[current=page]:bg-(--surface)" : "h-14 w-[clamp(50px,17vw,90px)] gap-[3px] rounded-full hover:bg-(--surface-muted)"} flex-col items-center justify-center text-(--text-faint) transition-colors aria-[current=page]:text-(--accent)`}
          >
            <Icon
              size={rail ? 23 : 22}
              weight={activeHref === href ? "fill" : rail ? "light" : "regular"}
            />
            <span
              className={`font-mono ${rail ? "text-[10px]" : "text-[9px]"} tracking-[1.1px] uppercase`}
            >
              {label}
            </span>
            {!rail && (
              <span
                aria-hidden
                className={`size-1 rounded-full ${activeHref === href ? "bg-current" : ""}`}
              />
            )}
          </Link>
        ))}
    </nav>
  );
}
