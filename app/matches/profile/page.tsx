import { AccountModes } from "@/components/onboarding/AccountModes";
import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";
import { getValidAccessToken } from "@/lib/server/session";
import { AccountError } from "@/components/onboarding/AccountError";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import { redirect } from "next/navigation";
export default async function ProfilePage() {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");
  let me: { id: string };
  try {
    me = await cmServerAuthedRequest("/users/me", {
      method: "GET",
      accessToken,
    });
  } catch (err) {
    if (err instanceof CmServerError && err.status !== 401)
      return <AccountError message={err.message} />;
    return await handleSsrFailure(err);
  }
  return (
    <div className="flex h-full w-full flex-col">
      <BackToMatchesLink />
      <AccountModes mode="dating" initialSubject={me.id} />
    </div>
  );
}
