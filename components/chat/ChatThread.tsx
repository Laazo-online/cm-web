"use client";

import { useEffect, useRef, useState } from "react";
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
import type { Message, PitchCardData, RevealStatus } from "@/lib/chatApi";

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
  initialMessages,
  initialNextCursor,
  initialPitchCard,
  initialRevealStatus,
}: {
  matchId: string;
  backHref?: "/matches" | "/weekly-event";
  initialMessages: Message[];
  initialNextCursor: string | null;
  initialPitchCard: PitchCardData | null;
  initialRevealStatus: RevealStatus | null;
}) {
  const me = useCurrentUser();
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
    historyError,
    sendError,
    reconnect,
    resync,
    markSeen,
    ended,
    markEnded,
  } = useChat(matchId, me.id, {
    messages: initialMessages,
    nextCursor: initialNextCursor,
    pitchCard: initialPitchCard,
  });
  // Hoisted up from RevealModal so its socket listeners (photo:requested /
  // photo:revealed) run for the whole lifetime of the open thread, not just
  // while the modal happens to be open — otherwise an event that arrives
  // while it's closed is silently missed.
  const reveal = useThreadActions(
    matchId,
    me.id,
    initialRevealStatus,
    canSend,
    ended,
    markEnded,
  );
  const [dialog, setDialog] = useState<ModerationAction | null>(null);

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

  const name = displayHandle === "…" ? "Someone new" : displayHandle.split("-")
    .filter((part) => part && !/^\d+$/.test(part))
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ") || "Someone new";

  if (ended || reveal.ended) return <EndedThread backHref={backHref} />;

  return (
    <div className="flex h-full w-full flex-col bg-(--bg)">
      <ChatHeader
        backHref={backHref}
        displayHandle={displayHandle}
        name={name}
        status={reveal.status}
        onOpenReveal={openReveal}
      />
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
      {(connectionError || syncError || sendError || syncing) && (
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
          {syncing && <p role="status">Refreshing messages…</p>}
        </div>
      )}
      <div className="flex-1 overflow-hidden">
        <MessageList
          messages={messages}
          pitchCard={pitchCard}
          currentUserId={me.id}
          otherDisplayHandle={displayHandle}
          nextCursor={nextCursor}
          loadingOlder={loadingOlder}
          otherTyping={otherTyping}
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
        otherDisplayHandle={displayHandle}
        onCancelReply={() => setReplyTo(null)}
        onSend={sendMessage}
        onTyping={notifyTyping}
        onStopTyping={stopTyping}
      />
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
