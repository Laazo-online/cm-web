import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest, CmServerError } from "@/lib/server/cmServer";
import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import { validOnboardingStatus } from "@/lib/onboarding";
import { AccountError } from "@/components/onboarding/AccountError";
import {
  FriendsShell,
  type FriendsViewer,
} from "@/components/friends/FriendsShell";
import {
  ExploreScreen,
  ExploreAccessError,
} from "@/components/explore/ExploreScreen";
export default async function ExplorePage() {
  const token = await getValidAccessToken();
  if (!token) redirect("/login");
  let me, status;
  try {
    [me, status] = await Promise.all([
      cmServerAuthedRequest<FriendsViewer>("/users/me", {
        method: "GET",
        accessToken: token,
      }),
      cmServerAuthedRequest<unknown>("/onboarding/status", {
        method: "GET",
        accessToken: token,
      }),
    ]);
  } catch (e) {
    if (e instanceof CmServerError && e.status !== 401)
      return (
        <ExploreAccessError
          message={e.message}
          clearCache={[403, 404, 409].includes(e.status)}
        />
      );
    return await handleSsrFailure(e);
  }
  if (
    !validOnboardingStatus(status) ||
    !me ||
    typeof me.id !== "string" ||
    !me.id ||
    !(me.displayHandle === null || typeof me.displayHandle === "string") ||
    !["active", "paused", "suspended", "deleted"].includes(me.status)
  )
    return <AccountError message="Could not verify your Explore account." />;
  return (
    <FriendsShell key={me.id} viewer={me} dating={status.onboardingStatus === "completed"} friends={status.friends.completed}>
      <ExploreScreen
        key={me.id}
        complete={status.friends.completed}
        started={status.friends.started}
      />
    </FriendsShell>
  );
}
