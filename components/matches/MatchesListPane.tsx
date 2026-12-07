"use client";

import Link from "next/link";
import { useMatches } from "@/hooks/useMatches";
import { accountMessage } from "@/lib/accountPresentation";
import { useCurrentUser } from "./CurrentUserContext";
import { MatchRow } from "./MatchRow";
import { PausedBanner } from "./PausedBanner";
import { EmptyState } from "./EmptyState";
import {
  ConversationListHeading,
  ConversationListSection,
} from "@/components/chat/ConversationList";
import type { AdmissionStatus, MatchListItem } from "@/lib/matchesApi";

const ACTIVE_MATCH_CAP = 3;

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
    matches: allMatches,
    loading,
    error,
    previews,
    typing,
    unread,
    previewError,
    reload,
    admissionStatus,
  } = useMatches(me.id, {
    me,
    matches: initialMatches,
    waitlisted: initialWaitlisted,
    admissionStatus: initialAdmissionStatus,
  });

  const matches = allMatches.filter((match) => match.source !== "event");
  const hasEventMatch = allMatches.some((match) => match.source === "event");
  const accountNotice =
    account.status === "suspended" ||
    account.status === "deleted" ||
    (admissionStatus !== "on_pause" && account.profileStatus !== "ready")
      ? accountMessage(account, true)
      : null;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <ConversationListHeading>Dating.</ConversationListHeading>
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
      <div className="lz-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto">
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
        ) : matches.length === 0 ? (
          <div className="my-auto flex flex-col items-center gap-5 px-6 py-6 text-center">
            {accountNotice ? (
              <div className="space-y-3">
                <p>{accountNotice}</p>
                <button onClick={reload}>Refresh status</button>
              </div>
            ) : (
              <EmptyState
                admissionStatus={admissionStatus}
                lookingFor={account.lookingFor}
              />
            )}
            {hasEventMatch && (
              <Link
                href="/weekly-event"
                className="w-full max-w-[320px] rounded-xl border border-(--border-subtle) px-4 py-3.5 text-center text-base text-(--accent) hover:bg-(--surface)"
              >
                View your match in Event
              </Link>
            )}
          </div>
        ) : (
          <div className="mx-auto w-full max-w-[620px] space-y-3 pt-8 pb-4">
            <p className="px-5 font-mono text-xs text-(--text-muted)">
              {matches.length}/{ACTIVE_MATCH_CAP} matches
              {matches.length >= ACTIVE_MATCH_CAP &&
                " · unmatch to get more matches"}
            </p>
            <ConversationListSection label="Messages" count={matches.length}>
              <div className="flex flex-col">
                {matches.map((match) => (
                  <MatchRow
                    key={match.id}
                    match={match}
                    preview={previews[match.id]}
                    isTyping={Boolean(typing[match.id])}
                    isUnread={Boolean(unread[match.id])}
                    onOpen={() => {}}
                  />
                ))}
              </div>
            </ConversationListSection>
          </div>
        )}
      </div>
    </div>
  );
}
