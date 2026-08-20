import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
import { ChatThread } from "@/components/chat/ChatThread";
import type { MessagePage, PitchCardData, RevealStatus } from "@/lib/chatApi";

export default async function ChatThreadPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  let messagePage: MessagePage;
  let pitchCard: PitchCardData | null;
  let revealStatus: RevealStatus;
  try {
    [messagePage, pitchCard, revealStatus] = await Promise.all([
      cmServerAuthedRequest<MessagePage>(`/matches/${matchId}/messages`, {
        method: "GET",
        accessToken,
      }),
      cmServerAuthedRequest<PitchCardData | null>(`/matches/${matchId}/pitch`, {
        method: "GET",
        accessToken,
      }),
      cmServerAuthedRequest<RevealStatus>(`/matches/${matchId}/reveal-status`, {
        method: "GET",
        accessToken,
      }),
    ]);
  } catch (err) {
    if (err instanceof CmServerError && err.status === 401) redirect("/login");
    // A stale link to an ended/nonexistent match (403/404), or any other
    // failure — the matches list is still a valid, actionable fallback.
    if (err instanceof CmServerError) redirect("/matches");
    throw err;
  }

  return (
    <ChatThread
      matchId={matchId}
      initialMessages={messagePage.messages}
      initialNextCursor={messagePage.nextCursor ?? null}
      initialPitchCard={pitchCard}
      initialRevealStatus={revealStatus}
    />
  );
}
