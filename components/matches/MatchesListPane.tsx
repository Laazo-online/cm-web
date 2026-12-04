"use client";

import { ActivityHints } from "@/components/ActivityHints";
import { useState } from "react";
import { useMatches } from "@/hooks/useMatches";
import { parseMessageContent } from "@/lib/chatReply";
import { IconSearch } from "@/components/icons";
import { accountMessage } from "@/lib/accountPresentation";
import { useCurrentUser } from "./CurrentUserContext";
import { MatchRow } from "./MatchRow";
import { PausedBanner } from "./PausedBanner";
import { EmptyState } from "./EmptyState";
import { WeeklyEventCard } from "@/components/weekly/WeeklyViews";
import type { AdmissionStatus, MatchListItem } from "@/lib/matchesApi";

export function MatchesListPane({
  initialMatches,
  initialWaitlisted,
  initialAdmissionStatus,
}: {
  initialMatches: MatchListItem[];
  initialWaitlisted: boolean;
  initialAdmissionStatus: AdmissionStatus;
}) {
  const me = useCurrentUser();
  const {
    account,
    matches,
    loading,
    error,
    previews,
    typing,
    unread,
    previewError,
    reload,
    admissionStatus,
    waitlisted,
  } = useMatches(me.id, {
    me,
    matches: initialMatches,
    waitlisted: initialWaitlisted,
    admissionStatus: initialAdmissionStatus,
  });

  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visibleMatches = q
    ? matches.filter((match) => {
        const handle = match.otherParticipant?.displayHandle ?? "";
        const previewText = previews[match.id]
          ? parseMessageContent(previews[match.id].content).text
          : (match.otherParticipant?.pitch ?? "");
        return (
          handle.toLowerCase().includes(q) ||
          previewText.toLowerCase().includes(q)
        );
      })
    : matches;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <div className="flex h-16 flex-none items-center border-b border-(--border-subtle) pr-5 pl-16 lg:pl-5">
        <span
          className="text-[26px] leading-none tracking-tight text-(--sand-300)"
          style={{ fontFamily: "var(--font-display)" }}
        >
          laazo<span className="text-(--accent)">.</span>
        </span>
      </div>
      {admissionStatus === "on_pause" && <PausedBanner />}
      {error && matches.length > 0 && (
        <p role="alert" className="px-5 py-3 text-sm text-(--paper-dim)">
          {error}{" "}
          <button
            className="underline"
            disabled={loading}
            onClick={() => void reload()}
          >
            Retry matches
          </button>
        </p>
      )}
      {previewError && (
        <p role="alert" className="px-5 py-3 text-sm text-(--paper-dim)">
          {previewError}{" "}
          <button
            className="underline"
            disabled={loading}
            onClick={() => void reload()}
          >
            Retry previews
          </button>
        </p>
      )}
      {matches.length > 0 && (
        <div className="px-4 pt-3 pb-2">
          <div className="flex h-10.5 items-center gap-2.5 rounded-xl border border-(--border-subtle) bg-(--fern-900) px-3.5">
            <IconSearch size={18} className="flex-none text-(--smoke-dim)" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="search matches"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-(--sand-300) outline-none placeholder:text-(--smoke-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            />
          </div>
        </div>
      )}
      <div className="lz-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto">
        <ActivityHints subject={me.id} available={["active", "paused"].includes(account.status)} />
        <WeeklyEventCard subject={me.id} />
        {loading && matches.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <p
              className="text-sm text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              Loading…
            </p>
          </div>
        ) : error && matches.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p
              className="text-sm text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {error}
            </p>
            <button
              type="button"
              onClick={reload}
              className="text-sm text-(--sand-400)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              Try again
            </button>
          </div>
        ) : matches.length === 0 && accountMessage(account, true) ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <p>{accountMessage(account, true)}</p>
            <button onClick={reload}>Refresh status</button>
          </div>
        ) : matches.length === 0 ? (
          <EmptyState
            paused={admissionStatus === "on_pause"}
            pendingClearance={admissionStatus === "pending_clearance"}
            waitlisted={waitlisted}
          />
        ) : visibleMatches.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-6 text-center">
            <p
              className="text-sm text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              No matches found for &ldquo;{query.trim()}&rdquo;.
            </p>
          </div>
        ) : (
          <div className="flex flex-col pt-1">
            {(["event", "standard"] as const).map((source) => {
              const rows = visibleMatches.filter(
                (match) => (match.source ?? "standard") === source,
              );
              return (
                rows.length > 0 && (
                  <section
                    key={source}
                    aria-label={
                      source === "event"
                        ? "Weekly event matches"
                        : "Regular matches"
                    }
                  >
                    {source === "event" && (
                      <h2 className="px-5 py-2 text-sm text-(--sand-300)">
                        Weekly event matches
                      </h2>
                    )}
                    {rows.map((match) => (
                      <MatchRow
                        key={match.id}
                        match={match}
                        preview={previews[match.id]}
                        isTyping={Boolean(typing[match.id])}
                        isUnread={Boolean(unread[match.id])}
                        onOpen={() => {}}
                      />
                    ))}
                  </section>
                )
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
