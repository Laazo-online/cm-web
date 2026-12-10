"use client";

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
import type { OnboardingStatus } from "@/lib/onboarding";
import Link from "next/link";
import type { MatchListItem } from "@/lib/matchesApi";

const ACTIVE_MATCH_CAP = 3;

export function MatchesListPane({
  pitchRecovery,
  initialMatches,
  initialNextCursor,
}: {
  pitchRecovery?: OnboardingStatus["pitchRecovery"];
  initialMatches: MatchListItem[];
  initialNextCursor: string | null;
}) {
  const me = useCurrentUser();
  const {
    account,
    matches: allMatches,
    loading,
    ready,
    error,
    previews,
    unread,
    previewError,
    reload,
    admissionStatus,
    justMatched,
    dismissNewMatchBanner,
  } = useMatches(me.id, {
    me,
    matches: initialMatches,
    nextCursor: initialNextCursor,
  });

  const matches = allMatches.filter((match) => match.source !== "event");
  const eventMatches = allMatches.filter((match) => match.source === "event");
  const accountNotice =
    account.status === "suspended" ||
    account.status === "deleted" ||
    (admissionStatus !== "on_pause" && account.profileStatus !== "ready")
      ? accountMessage(account, true)
      : null;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <ConversationListHeading>Dating.</ConversationListHeading>
      {justMatched && (
        <div role="status" className="px-4 pt-3">
          <button type="button" onClick={dismissNewMatchBanner}
            className="w-full rounded-xl border border-(--accent)/30 bg-(--accent)/10 px-4 py-3 text-left text-sm font-medium">
            Someone new just landed here ↓<span className="sr-only">. Dismiss</span>
          </button>
        </div>
      )}
      {admissionStatus === "on_pause" && <PausedBanner />}
      {error && ready && (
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
        {!ready && !error && allMatches.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <p
              className="text-sm text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              Loading…
            </p>
          </div>
        ) : !ready && error && allMatches.length === 0 ? (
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
        ) : allMatches.length === 0 ? (
          <div className="my-auto flex flex-col items-center gap-5 px-6 py-6 text-center">
            {accountNotice && account.profileStatus === "failed" && account.status === "active" ? (
              <section className="mx-auto flex w-full max-w-xs flex-col items-center">
                <h2 className="text-2xl leading-tight [font-family:var(--font-lz-heading)]">
                  {pitchRecovery === "queued" ? "Your pitch is on its way" : "Let’s try your pitch again"}
                </h2>
                <p className="mt-3 text-base leading-relaxed text-(--paper-dim)">
                  {pitchRecovery === "queued"
                    ? "Your answers are saved. We’ll try preparing your pitch again automatically."
                    : "Review your answers and submit them again to prepare your Dating pitch."}
                </p>
                <Link href="/onboarding/retake/dating" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full border border-(--accent) bg-(--accent) px-7 font-semibold text-(--accent-text) focus-visible:outline-2 focus-visible:outline-offset-4">
                  Edit Dating answers
                </Link>
              </section>
            ) : accountNotice ? (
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
          </div>
        ) : (
          <div className="mx-auto w-full max-w-[620px] space-y-3 pt-8 pb-4">
            {matches.length > 0 && (
              <p className="px-5 font-mono text-xs text-(--text-muted)">
                {matches.length}/{ACTIVE_MATCH_CAP} matches
                {matches.length >= ACTIVE_MATCH_CAP && " · unmatch to get more matches"}
              </p>
            )}
            {[
              { label: "Messages", rows: matches },
              { label: "Weekly Event", rows: eventMatches },
            ].filter(({ rows }) => rows.length > 0).map(({ label, rows }) => (
              <ConversationListSection key={label} label={label} count={rows.length}>
                {rows.map((match) => (
                  <MatchRow
                    key={match.id}
                    match={match}
                    preview={previews[match.id]}
                    viewer={me.id}
                    isUnread={Boolean(unread[match.id])}
                    onOpen={() => {}}
                  />
                ))}
              </ConversationListSection>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
