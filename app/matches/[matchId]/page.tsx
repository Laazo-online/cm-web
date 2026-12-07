import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { ChatThread } from "@/components/chat/ChatThread";
import {
  resolveOnboardingRoute,
  type OnboardingStatus,
} from "@/lib/onboarding";
import { getDatingGateStatus } from "@/lib/server/datingGate";
import type { MessagePage, PitchCardData, RevealStatus } from "@/lib/chatApi";
import { CmServerError } from "@/lib/server/cmServer";
import { validRevealStatus } from "@/lib/threadActionContracts";
import Link from "next/link";

export default async function ChatThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ matchId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const [{ matchId }, { from }] = await Promise.all([params, searchParams]);
  const backHref = from === "event" ? "/weekly-event" : "/matches";
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  let status: OnboardingStatus;
  try {
    status = await getDatingGateStatus(accessToken);
  } catch (err) {
    return await handleSsrFailure(err);
  }
  if (status.onboardingStatus !== "completed")
    redirect(resolveOnboardingRoute(status));

  let messagePage: MessagePage;
  let pitchCard: PitchCardData | null;
  let revealStatus: RevealStatus | null;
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
      })
        .then((value) => (validRevealStatus(value) ? value : null))
        .catch((error) => {
          if (error instanceof CmServerError && error.status === 401)
            throw error;
          return null;
        }),
    ]);
  } catch (err) {
    if (err instanceof CmServerError && [403, 404].includes(err.status)) {
      return (
        <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center text-(--paper-dim)">
          <h1 className="text-xl text-(--sand-300)">
            Conversation unavailable
          </h1>
          <p>This conversation is no longer available to your account.</p>
          <Link href={backHref} className="underline">
            Return to {backHref === "/weekly-event" ? "Event" : "matches"}
          </Link>
        </main>
      );
    }
    return await handleSsrFailure(err);
  }

  return (
    <ChatThread
      key={matchId}
      matchId={matchId}
      backHref={backHref}
      initialMessages={messagePage.messages}
      initialNextCursor={messagePage.nextCursor ?? null}
      initialPitchCard={pitchCard}
      initialRevealStatus={revealStatus}
    />
  );
}
