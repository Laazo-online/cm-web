"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useActivity } from "@/hooks/useActivity";
import { enterDatingSocket } from "@/lib/socket";
export function ActivityHints({
  subject,
  available = true,
  full = false,
  hideEmpty = false,
}: {
  subject: string;
  available?: boolean;
  full?: boolean;
  hideEmpty?: boolean;
}) {
  const activity = useActivity(subject, available);
  useEffect(() => {
    if (full && available && !activity.restricted) return enterDatingSocket();
  }, [available, full, activity.restricted]);
  if (hideEmpty && !full && !activity.rows.length) return null;
  return (
    <section
      aria-label="In-page updates"
      data-activity-ready={activity.verified}
      className="border-b border-(--border-subtle) bg-(--fern-900) p-3 text-sm text-(--paper-dim) [overflow-wrap:anywhere]"
    >
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/activity" className="underline">
          Updates{activity.rows.length ? ` (${activity.rows.length})` : ""}
        </Link>
        {full && (
          <>
            <button className="underline" onClick={activity.refresh}>
              Refresh account
            </button>
            <button
              className="underline"
              disabled={!activity.rows.length}
              onClick={activity.clear}
            >
              Dismiss all updates
            </button>
          </>
        )}
      </div>
      {full && activity.error && (
        <p role="alert" className="mt-3">
          {activity.error}
        </p>
      )}
      {full && available && !activity.verified && !activity.error && (
        <p role="status" className="mt-3">Checking recent updates…</p>
      )}
      {full && activity.verified && !activity.rows.length && (
        <p className="mt-3">
          No recent in-page updates. Open your lists below to check current
          activity.
        </p>
      )}
      <ul aria-live="polite" className="space-y-2">
        {activity.rows.slice(0, full ? 8 : 2).map((row) => (
          <li key={row.key} className="mt-3 flex flex-wrap items-center gap-3">
            <a href={row.entry} className="underline">
              {row.label}
            </a>
            <button
              aria-label={`Dismiss ${row.label}`}
              className="px-2 underline"
              onClick={() => activity.dismiss(row.key)}
            >
              Dismiss
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
