import { ConversationEmptyState } from "../chat/ConversationEmptyState";
import type { AdmissionStatus } from "@/lib/matchesApi";

export function EmptyState({
  admissionStatus,
  lookingFor,
}: {
  admissionStatus: AdmissionStatus;
  lookingFor: string[] | null;
}) {
  const paused = admissionStatus === "on_pause";
  const waitingForClearance =
    admissionStatus === "pending_clearance" &&
    !lookingFor?.some((gender) => gender !== "woman");

  const heading = paused
    ? "Matching is on hold."
    : waitingForClearance
      ? "You’re on the waiting list."
      : "You’re in line.";

  const body = paused
    ? "Reactivate your profile from the profile section to start matching again."
    : waitingForClearance
      ? "We'll let you know when you're ready to meet someone."
      : "Matches are handed out fairly, a few at a time. Yours is on its way - we'll nudge you when it lands.";

  return <ConversationEmptyState heading={heading} body={body} />;
}
