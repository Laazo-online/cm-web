import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { ChatThread } from "@/components/chat/ChatThread";
import {
  resolveOnboardingRoute,
  type OnboardingStatus,
} from "@/lib/onboarding";
import { getIncompleteDatingStatus } from "@/lib/server/datingGate";

export default async function ChatThreadPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  let status: OnboardingStatus | null;
  try {
    status = await getIncompleteDatingStatus(accessToken);
  } catch (err) {
    return await handleSsrFailure(err);
  }
  if (status)
    redirect(resolveOnboardingRoute(status));

  return <ChatThread key={matchId} matchId={matchId} />;
}
