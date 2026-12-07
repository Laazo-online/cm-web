"use client";
import { useState } from "react";
import {
  reportReasons,
  unmatchReasons,
  type ModerationAction,
} from "@/lib/threadActions";
import type { ThreadActionState } from "@/lib/threadActions";
import { DialogFrame } from "./DialogFrame";
const button =
  "rounded-full border border-(--border-subtle) px-5 py-3 disabled:opacity-40";

export function ThreadActionDialog({
  kind,
  state,
  onSubmit,
  onCheck,
  onClose,
  canSend,
}: {
  kind: ModerationAction | null;
  state: ThreadActionState;
  onSubmit: (
    kind: ModerationAction,
    reason?: string,
    details?: string,
  ) => boolean;
  onCheck: () => void;
  onClose: () => void;
  canSend: boolean;
}) {
  const [reportReason, setReportReason] = useState(""),
    [unmatchReason, setUnmatchReason] = useState(""),
    [details, setDetails] = useState("");
  if (!kind || state.ended) return null;
  const pending = !!state.busy,
    blocked = !!state.uncertain && !state.retryAllowed;
  const title =
    kind === "report"
      ? "Report this person?"
      : kind === "block"
        ? "Block this person?"
        : "Unmatch?";
  return (
    <DialogFrame title={title} onClose={onClose}>
      <p>
        {kind === "report"
          ? "This ends the match, prevents future matching and sends your report to the Laazo team. They won't be told who reported them."
          : kind === "block"
            ? "This ends the match and prevents future matching with this person."
            : "This ends the conversation for both of you. This can't be undone."}
      </p>
      {kind !== "block" && (
        <fieldset disabled={pending} className="mt-4 space-y-2">
          <legend className="mb-2">
            {kind === "report"
              ? "Why are you reporting this person?"
              : "Why are you unmatching?"}
          </legend>
          {(kind === "report" ? reportReasons : unmatchReasons).map(
            ([value, label]) => (
              <label
                key={value}
                className="flex gap-3 rounded-xl border border-(--border-subtle) p-3"
              >
                <input
                  type="radio"
                  name={kind + "-reason"}
                  checked={
                    (kind === "report" ? reportReason : unmatchReason) === value
                  }
                  onChange={() =>
                    kind === "report"
                      ? setReportReason(value)
                      : setUnmatchReason(value)
                  }
                />
                {label}
              </label>
            ),
          )}
        </fieldset>
      )}
      {kind === "report" && reportReason === "other" && (
        <label className="mt-4 block">
          Additional details (optional)
          <textarea
            className="mt-2 min-h-28 w-full rounded-xl border border-(--border-subtle) bg-(--fern-900) p-3"
            disabled={pending}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
          />
        </label>
      )}
      {kind === "unmatch" && unmatchReason === "inactive" && (
        <p className="mt-3 text-sm">
          This also flags inactivity. They will only be told that the match
          ended.
        </p>
      )}
      {pending && (
        <p role="status" className="mt-4">
          Waiting for the server to confirm the action. Closing this dialog will
          not cancel it.
        </p>
      )}
      {state.actionError && (
        <p role="alert" className="mt-4">
          {state.actionError}
        </p>
      )}
      {state.uncertain && (
        <button
          className={button + " mt-4"}
          disabled={state.checkingMatch}
          onClick={onCheck}
        >
          {state.checkingMatch ? "Checking match…" : "Check match status"}
        </button>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button className={button} onClick={onClose}>
          {pending ? "Return to chat" : "Cancel"}
        </button>
        <button
          className={button + " text-(--danger)"}
          disabled={
            pending ||
            blocked ||
            !canSend ||
            (kind === "report" && !reportReason) ||
            (kind === "unmatch" && !unmatchReason)
          }
          onClick={() =>
            onSubmit(
              kind,
              kind === "report" ? reportReason : unmatchReason,
              details,
            )
          }
        >
          {state.uncertain
            ? "Send action again"
            : kind === "report"
              ? "Report & block"
              : kind === "block"
                ? "Block person"
                : "Confirm unmatch"}
        </button>
      </div>
    </DialogFrame>
  );
}
