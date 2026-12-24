"use client";
import { formatHandle } from "@/lib/avatars";
import { usePeerTyping } from "@/lib/peerTyping";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { clearWarning, hasRecentReply, subscribeWarnings, warningFor } from "@/lib/datingWarnings";
import { useChat } from "@/hooks/useChat";
import { useThreadActions } from "@/hooks/useThreadActions";
import type { ModerationAction } from "@/lib/threadActions";
import { ThreadActionDialog } from "./ThreadActionDialog";
import { ReturnLink } from "@/components/ReturnLink";
import { useCurrentUser } from "@/components/matches/CurrentUserContext";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { Composer } from "./Composer";
import { RevealModal } from "./RevealModal";

function EndedThread({ backHref }: { backHref: "/matches" | "/weekly-event" }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <main className="flex h-full w-full flex-col items-center justify-center gap-5 p-6 text-center text-(--paper-dim)">
      <h1 ref={heading} tabIndex={-1} className="text-2xl text-(--sand-300)">
        This match has ended
      </h1>
      <p>This conversation is no longer available.</p>
      <ReturnLink
        className="rounded-full border border-(--border-subtle) px-5 py-3"
        href={backHref}
      >
        Return to {backHref === "/weekly-event" ? "Event" : "matches"}
      </ReturnLink>
    </main>
  );
}

export function ChatThread({
  matchId,
  backHref = "/matches",
}: {
  matchId: string;
  backHref?: "/matches" | "/weekly-event";
}) {
  const me = useCurrentUser();
  const peerTyping = usePeerTyping("dating", matchId, me.id);
  const {
    messages,
    pitchCard,
    otherTyping,
    nextCursor,
    loadingOlder,
    loadOlder,
    sendMessage,
    retryMessage,
    replyTo,
    setReplyTo,
    notifyTyping,
    stopTyping,
    canSend,
    connectionError,
    syncError,
    syncing,
    historyReady,
    historyError,
    sendError,
    reconnect,
    resync,
    markSeen,
    ended,
    markEnded,
  } = useChat(matchId, me.id);
  // Hoisted up from RevealModal so its socket listeners (photo:requested /
  // photo:revealed) run for the whole lifetime of the open thread, not just
  // while the modal happens to be open — otherwise an event that arrives
  // while it's closed is silently missed.
  const reveal = useThreadActions(
    matchId,
    me.id,
    null,
    canSend,
    ended,
    markEnded,
  );
  const [dialog, setDialog] = useState<ModerationAction | null>(null);
  const warnedAt = useSyncExternalStore(subscribeWarnings, () => warningFor(matchId), () => undefined);
  const resolved = ended || reveal.ended ||
    (warnedAt !== undefined && hasRecentReply(matchId, warnedAt, messages));
  useEffect(() => {
    if (resolved && warnedAt !== undefined && warningFor(matchId) === warnedAt) clearWarning(matchId);
  }, [matchId, resolved, warnedAt]);

  const owner = reveal.owner;
  useEffect(() => {
    function restore() {
      if (history.state?.cmReveal === matchId) owner.open();
      else if (owner.snapshot().open) owner.close();
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [matchId, owner]);
  function openReveal() {
    if (history.state?.cmReveal !== matchId)
      history.pushState({ ...history.state, cmReveal: matchId }, "");
    owner.open();
  }
  function closeReveal() {
    owner.close();
    if (history.state?.cmReveal === matchId) history.back();
  }

  const displayHandle = pitchCard?.displayHandle ?? "…";

  const name = formatHandle(pitchCard?.displayHandle);

  if (ended || reveal.ended) return <EndedThread backHref={backHref} />;

  return (
    <div className="relative h-full w-full bg-(--bg)">
      <div inert={reveal.open} className={`flex h-full flex-col ${reveal.open ? "invisible" : ""}`}>
      <ChatHeader
        backHref={backHref}
        displayHandle={displayHandle}
        name={name}
        status={reveal.status}
        onOpenReveal={openReveal}
      />
      {warnedAt !== undefined && !resolved && historyReady && !historyError && (
        <div role="status" className="flex shrink-0 items-center gap-3 border-b border-(--border-subtle) bg-amber-300/10 px-4 py-3 text-sm text-(--paper-dim)">
          <svg aria-hidden="true" className="size-5 shrink-0 text-(--sand-300)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 6v6h4" />
          </svg>
          <div>
            <p className="font-semibold text-(--sand-300)">This match is about to expire</p>
            <p>A message from either of you keeps this chat open.</p>
          </div>
        </div>
      )}
      {(reveal.busy || reveal.uncertain) && (
        <div className="border-b border-(--border-subtle) px-5 py-3 text-sm text-(--paper-dim)">
          {reveal.busy ? (
            <p role="status">
              Waiting for {reveal.busy === "consent" ? "consent" : reveal.busy}{" "}
              confirmation…
            </p>
          ) : (
            <p role="alert">{reveal.actionError}</p>
          )}
          <button
            className="mt-2 underline"
            onClick={() =>
              reveal.busy === "consent" || reveal.uncertain === "consent"
                ? openReveal()
                : setDialog(
                    (reveal.busy || reveal.uncertain) as ModerationAction,
                  )
            }
          >
            View action
          </button>
        </div>
      )}
      {(connectionError || syncError || sendError || (syncing && !historyReady)) && (
        <div className="border-b border-(--border-subtle) px-5 py-3 text-sm text-(--paper-dim)">
          {connectionError && (
            <p role="status">
              {connectionError}{" "}
              {!ended && (
                <button className="underline" onClick={reconnect}>
                  Reconnect chat
                </button>
              )}
            </p>
          )}
          {syncError && (
            <p role="alert">
              Messages may be out of date: {syncError}{" "}
              <button className="underline" onClick={() => void resync()}>
                Retry message refresh
              </button>
            </p>
          )}
          {sendError && <p role="alert">{sendError}</p>}
          {syncing && !historyReady && <p role="status">Loading messages…</p>}
        </div>
      )}
      <div className="flex-1 overflow-hidden">
        <MessageList
          messages={messages}
          pitchCard={pitchCard}
          currentUserId={me.id}
          otherDisplayHandle={name}
          nextCursor={nextCursor}
          loadingOlder={loadingOlder}
          otherTyping={otherTyping || peerTyping}
          onLoadOlder={loadOlder}
          onReply={setReplyTo}
          onRetry={retryMessage}
          historyError={historyError}
          onSeen={markSeen}
        />
      </div>
      <Composer
        replyTo={replyTo}
        currentUserId={me.id}
        otherDisplayHandle={name}
        onCancelReply={() => setReplyTo(null)}
        onSend={sendMessage}
        onTyping={notifyTyping}
        onStopTyping={stopTyping}
      />
      </div>
      {reveal.open && (
        <RevealModal
          state={reveal}
          name={name}
          handle={displayHandle}
          onModerate={(kind) => {
            closeReveal();
            setDialog(kind);
          }}
          canSend={canSend}
          onConsent={() => reveal.owner.submit("consent")}
          onRefresh={() => void reveal.owner.refreshStatus()}
          onRefreshPhotos={() => void reveal.owner.refreshPhotos(true)}
          onImageError={reveal.owner.imageFailed}
          onClose={closeReveal}
        />
      )}
      <ThreadActionDialog
        kind={dialog}
        state={reveal}
        canSend={canSend}
        onClose={() => setDialog(null)}
        onCheck={() => void reveal.owner.checkMatch()}
        onSubmit={reveal.owner.submit}
      />
    </div>
  );
}
