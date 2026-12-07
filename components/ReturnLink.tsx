"use client";
import Link from "next/link";
import type { ComponentProps } from "react";

type BrowserNavigation = {
  currentEntry: { index: number } | null;
  entries(): { index: number; url: string | null }[];
};

// Pop to the parent when it is the preceding entry. Deep links and browsers
// without the Navigation API use the explicit parent route.
export function ReturnLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string }) {
  return <Link {...props} href={href} replace onNavigate={(event) => {
    const navigation = (window as Window & { navigation?: BrowserNavigation }).navigation;
    const parent = navigation?.currentEntry;
    const previous = parent && navigation?.entries().find(entry => entry.index === parent.index - 1);
    if (previous?.url === new URL(href, window.location.href).href) {
      event.preventDefault();
      window.history.back();
    }
  }} />;
}
