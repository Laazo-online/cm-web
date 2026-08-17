"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getChatSocket } from "@/lib/socket";
import { ConfirmDialog } from "./ConfirmDialog";

type Action = "unmatch" | "block" | "report" | null;

export function OverflowMenu({
  matchId,
  onClose,
}: {
  matchId: string;
  onClose: () => void;
}) {
  const [confirming, setConfirming] = useState<Action>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const fire = (action: Exclude<Action, null>) => {
    setPending(true);
    setError(null);
    const socket = getChatSocket();
    const eventName =
      action === "unmatch"
        ? "unmatch:user"
        : action === "block"
          ? "block:user"
          : "report:user";
    const payload =
      action === "report" ? { matchId, reason: "other" } : { matchId };

    const handleEnded = (endedPayload: { matchId: string }) => {
      if (endedPayload.matchId !== matchId) return;
      cleanup();
      router.push("/matches");
    };
    const handleError = (errPayload: { message?: string }) => {
      cleanup();
      setPending(false);
      setError(errPayload.message ?? "Something went wrong. Please try again.");
    };
    const cleanup = () => {
      socket.off("match:ended", handleEnded);
      socket.off("room:error", handleError);
      cleanupRef.current = null;
    };

    socket.on("match:ended", handleEnded);
    socket.on("room:error", handleError);
    cleanupRef.current = cleanup;
    socket.emit(eventName, payload);
    setConfirming(null);
  };

  return (
    <>
      <div className="absolute right-0 top-9 z-20 w-44 rounded-lg bg-(--fern-700) py-1 shadow-xl">
        {error && (
          <p className="px-3 py-2 text-xs text-(--danger)">{error}</p>
        )}
        <button
          type="button"
          onClick={() => setConfirming("unmatch")}
          disabled={pending}
          className="block w-full px-3 py-2 text-left text-sm text-(--paper-dim) hover:bg-(--fern-600) disabled:opacity-40"
        >
          Unmatch
        </button>
        <button
          type="button"
          onClick={() => setConfirming("block")}
          disabled={pending}
          className="block w-full px-3 py-2 text-left text-sm text-(--paper-dim) hover:bg-(--fern-600) disabled:opacity-40"
        >
          Block
        </button>
        <button
          type="button"
          onClick={() => setConfirming("report")}
          disabled={pending}
          className="block w-full px-3 py-2 text-left text-sm text-(--danger) hover:bg-(--fern-600) disabled:opacity-40"
        >
          Report
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={pending}
          className="block w-full px-3 py-2 text-left text-xs text-(--paper-dim) hover:bg-(--fern-600) disabled:opacity-40"
        >
          Close
        </button>
      </div>
      {confirming === "unmatch" && (
        <ConfirmDialog
          title="Unmatch?"
          body="This ends the conversation for both of you. This can't be undone."
          confirmLabel="Unmatch"
          onConfirm={() => fire("unmatch")}
          onCancel={() => setConfirming(null)}
        />
      )}
      {confirming === "block" && (
        <ConfirmDialog
          title="Block this person?"
          body="They won't be able to match with you again. This can't be undone."
          confirmLabel="Block"
          onConfirm={() => fire("block")}
          onCancel={() => setConfirming(null)}
        />
      )}
      {confirming === "report" && (
        <ConfirmDialog
          title="Report this person?"
          body="This ends the match and sends a report to the Laazo team. This can't be undone."
          confirmLabel="Report"
          onConfirm={() => fire("report")}
          onCancel={() => setConfirming(null)}
        />
      )}
    </>
  );
}
