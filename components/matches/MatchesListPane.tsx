"use client";

import { useEffect } from "react";
import { useMatches } from "@/hooks/useMatches";
import { useCurrentUser } from "./CurrentUserContext";
import { MatchRow } from "./MatchRow";
import { PausedBanner } from "./PausedBanner";
import { EmptyState } from "./EmptyState";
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
    matches,
    loading,
    error,
    previews,
    typing,
    unread,
    markSeen,
    reload,
    admissionStatus,
    waitlisted,
  } = useMatches(me.id, {
    matches: initialMatches,
    waitlisted: initialWaitlisted,
    admissionStatus: initialAdmissionStatus,
  });

  useEffect(() => {
    reload();
  }, [reload]);

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto">
      {admissionStatus === "on_pause" && <PausedBanner />}
      {loading && matches.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <p
            className="text-sm text-(--paper-dim)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Loading…
          </p>
        </div>
      ) : error ? (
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
      ) : matches.length === 0 ? (
        <EmptyState
          paused={admissionStatus === "on_pause"}
          pendingClearance={admissionStatus === "pending_clearance"}
          waitlisted={waitlisted}
        />
      ) : (
        <div className="flex flex-col">
          {matches.map((match) => (
            <MatchRow
              key={match.id}
              match={match}
              preview={previews[match.id]}
              isTyping={Boolean(typing[match.id])}
              isUnread={Boolean(unread[match.id])}
              onOpen={() => markSeen(match.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
