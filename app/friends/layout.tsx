import { getModeGateStatus } from "@/lib/server/datingGate";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest, CmServerError } from "@/lib/server/cmServer";
import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import { AccountError } from "@/components/onboarding/AccountError";
import { FriendsPitchRecovery } from "@/components/friends/FriendsPitchRecovery";
import {
  FriendsShell,
  type FriendsViewer,
} from "@/components/friends/FriendsShell";
import {
  validOnboardingStatus,
  resolveOnboardingRoute,
} from "@/lib/onboarding";
export default async function FriendsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const token = await getValidAccessToken();
  if (!token) redirect("/login");
  let status, me;
  try {
    [status, me] = await Promise.all([
      getModeGateStatus(token, "friends"),
      cmServerAuthedRequest<FriendsViewer>("/users/me", {
        method: "GET",
        accessToken: token,
      }),
    ]);
  } catch (error) {
    if (error instanceof CmServerError && error.status !== 401)
      return <AccountError message={error.message} />;
    return await handleSsrFailure(error);
  }
  if (
    !validOnboardingStatus(status) ||
    !me ||
    typeof me.id !== "string" ||
    !me.id ||
    !(me.displayHandle === null || typeof me.displayHandle === "string") ||
    !["active", "paused", "suspended", "deleted"].includes(me.status)
  )
    return <AccountError message="Could not verify your Friends account." />;
  if (!status.friends.completed) {
    if (!status.friends.pitchRecovery) redirect(resolveOnboardingRoute(status));
    if (me.status !== "active" && me.status !== "paused") {
      return <AccountError message="Your account is unavailable." />;
    }
    return (
      <FriendsPitchRecovery
        key={me.id}
        subject={me.id}
        initialRecovery={status.friends.pitchRecovery}
        datingReady={status.onboardingStatus === "completed"}
      />
    );
  }
  return (
    <FriendsShell key={me.id} viewer={me} dating={status.onboardingStatus === "completed"} friends={status.friends.completed}>
      {children}
    </FriendsShell>
  );
}
