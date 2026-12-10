import Link from "next/link";
import type { ReactNode } from "react";

export function ModeDone({ mode, ready, title, message, children, pendingAction }: {
  mode: "dating" | "friends";
  ready: boolean;
  title?: string;
  message?: string;
  children?: ReactNode;
  pendingAction?: ReactNode;
}) {
  const action = "rounded-full lz-primary px-6 py-4 text-center font-semibold";
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-6 pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="flex flex-1 flex-col items-center justify-center px-2 text-center">
        <h1 className="mt-4 text-[40px] leading-[44px] tracking-[-1px] text-(--text) [font-family:var(--font-lz-heading)]">{title ?? "You're in."}</h1>
        <p aria-live="polite" className="mt-3 max-w-[300px] text-[15px] leading-[22px] text-(--text-muted)">
          {message ?? (mode === "friends"
            ? "Your friends profile is live. Explore to find people to hang out with."
            : "We're finding people who think like you. You'll see them as matches become available.")}
        </p>
        {children}
      </div>
      {ready ? (
        <Link replace href={mode === "friends" ? "/friends" : "/matches"} className={action}>
          Start exploring
        </Link>
      ) : (pendingAction ?? <button disabled className={action + " opacity-40"}>Setting things up…</button>)}
    </main>
  );
}
