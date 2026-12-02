import {notFound,redirect} from "next/navigation";
import {getValidAccessToken} from "@/lib/server/session";
import {CmServerError,cmServerAuthedRequest} from "@/lib/server/cmServer";
import {handleSsrFailure} from "@/lib/server/ssrRecovery";
import {validOnboardingStatus,resolveOnboardingRoute} from "@/lib/onboarding";
import {AccountError} from "@/components/onboarding/AccountError";
import {RetakeQuestions} from "@/components/onboarding/RetakeQuestions";
export default async function RetakePage({params,searchParams}:{params:Promise<{mode:string}>;searchParams:Promise<{from?:string}>}) {
  const {mode}=await params;if(mode!=="dating"&&mode!=="friends")notFound();
  const token=await getValidAccessToken();if(!token)redirect("/login");
  let status,me;
  try {[status,me]=await Promise.all([cmServerAuthedRequest<unknown>("/onboarding/status",{method:"GET",accessToken:token}),cmServerAuthedRequest<{id:string;status:string}>("/users/me",{method:"GET",accessToken:token})]);}catch(e){if(e instanceof CmServerError&&e.status!==401)return <AccountError message={e.message}/>;return await handleSsrFailure(e);}
  if(!validOnboardingStatus(status)||!me?.id)return <AccountError message="Could not verify your account. Refresh to try again."/>;
  if(!["active","paused"].includes(me.status))return <AccountError message="Your account is unavailable."/>;
  if(mode==="dating"?status.onboardingStatus!=="completed":!status.friends.completed)redirect(resolveOnboardingRoute(status));
  const origin=(await searchParams).from??mode;
  const returnPath=origin==="friends"&&status.friends.completed?"/friends/account":status.onboardingStatus==="completed"?"/matches/profile":"/friends/account";
  return <RetakeQuestions key={`${me.id}:${mode}`} subject={me.id} mode={mode} returnPath={returnPath}/>;
}
