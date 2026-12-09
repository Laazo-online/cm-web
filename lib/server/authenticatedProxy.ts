import { getModeGateStatus } from "./datingGate";
import { forgetModeCompletion, rememberModeCompletion } from "./modeCompletion";
import { NextRequest, NextResponse } from "next/server";
import { AT, RT, age, cookieOptions, invalidate, resolve, track, type Result } from "./sessionCoordinator";
import { datingWriteAllowed } from "../datingEligibility";
import { validOnboardingStatus, validTraitCatalog, type TraitQuestion } from "../onboarding";
import { CmServerError, cmServerAuthedRequest } from "./cmServer";
import {friendErrorFields,validFriendBody} from '../friendsContracts';
import {validExploreBody} from '../exploreContracts';
import {canAnswerWeek,validWeeklyAnswer,validWeeklyStatus} from '../weeklyEventContracts';
import {isFriendId} from '../friendsContracts';
function reply(body: unknown, status = 200) { return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } }); }
function subject(token: string): string | null { try { const x = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()); return typeof x.sub === "string" && x.sub ? x.sub : null; } catch { return null; } }
function write(response: NextResponse, result: Result, current: () => boolean) {
  if (!current()) return;
  if (result.kind === "ok" && result.update) { response.cookies.set(AT, result.update.accessToken, cookieOptions(age(result.update.accessToken))); response.cookies.set(RT, result.update.refreshToken, cookieOptions(30*86400)); }
  if (result.kind === "invalid") { response.cookies.delete(AT); response.cookies.delete(RT); }
}
export async function sessionEndpoint(request: NextRequest, socket = false) {
  if (!socket && request.nextUrl.searchParams.get("optional") === "1" &&
      !request.cookies.has(AT) && !request.cookies.has(RT)) {
    return reply({ authenticated: false });
  }
  const refresh = request.cookies.get(RT)?.value, tracking = track(refresh), current = tracking.current;
  try {
  const result = await resolve(request.cookies.get(AT)?.value, refresh, current, socket && request.nextUrl.searchParams.get("force") === "1");
  const response = result.kind === "ok" ? reply(socket ? { success: true, data: { accessToken: result.token } } : { authenticated: true }) : result.kind === "invalid" ? reply({ authenticated: false, code: "SESSION_INVALID" }, 401) : reply({ error: "Session temporarily unavailable.", code: "SESSION_UNAVAILABLE" }, 503);
  write(response, result, current); return response;
  } finally { tracking.release(); }
}
export async function authenticatedProxy(request: NextRequest, path: string, method: "GET" | "POST" | "PATCH" | "DELETE", onboarding = false) {
  const retake = onboarding && method === "POST" && /^retake\/(dating|friends)$/.test(path) ? path.split("/")[1] : null;
  const initialFriends = onboarding && method === "POST" && path === "friends/answers";
  const photo = !onboarding && /^users\/me\/photos(?:\/[123](?:\/upload-url)?)?$/.test(path);
  const exploreScope=!onboarding && path.startsWith('explore/');
  const eventScope=!onboarding && (path.startsWith('event-week/')||(path==='matches'&&request.headers.has('x-event-subject')));
  const friendScope=!onboarding && (path==='friend-matches'||path.startsWith('friend-matches/')||exploreScope);
  const accountMutation = !onboarding && ((path === "users/me" && ["PATCH", "DELETE"].includes(method)) || (method === "POST" && ["users/me/unpause", "auth/change-password"].includes(path)) || (photo && method !== "GET"));
  const accountScope = accountMutation || photo;
  const upstreamPath = retake === "dating" ? "answers/open" : retake === "friends" ? "friends/answers" : path;
  const refresh = request.cookies.get(RT)?.value, tracking = track(refresh, retake || initialFriends ? 185000 : accountScope||friendScope||eventScope ? 90000 : onboarding && method === "POST" && ["profile-basics", "answers/open", "answers/trait", "photos/upload-urls", "photos/complete"].includes(path) ? 90000 : undefined), current = tracking.current;
  try {
  let result = await resolve(request.cookies.get(AT)?.value, refresh, current);
  const body = ["POST", "PATCH"].includes(method) ? await request.json().catch(() => friendScope||eventScope ? null : ({})) : undefined;
  let data: unknown, token = "", err: unknown;
  for (let attempt = 0; attempt < 2 && result.kind === "ok" && current(); attempt++) {
    token = result.token;
    const scoped = onboarding && ["questions/trait", "answers/trait", "photos/upload-urls", "photos/complete", "start", "profile-basics", "answers/open", "friends/questions", "friends/start", "friends/answers"].includes(path);
    const editingAnswers = onboarding && path === "questions/open" && request.nextUrl.searchParams.get("edit") === "1";
    if ((scoped || retake || editingAnswers) && (!subject(token) || request.headers.get("x-onboarding-subject") !== subject(token))) { err = new CmServerError("Your session changed. Please restart onboarding.", 409); break; }
    if (accountScope && (!subject(token) || request.headers.get("x-account-subject") !== subject(token))) { err = new CmServerError("Your session changed. Refresh your account before continuing.", 409); break; }
    if(friendScope&&(!subject(token)||request.headers.get('x-friends-subject')!==subject(token))){err=new CmServerError('Your session changed. Refresh Friends before continuing.',409);break;}
    if(eventScope&&(!subject(token)||request.headers.get('x-event-subject')!==subject(token))){err=new CmServerError('Your session changed. Refresh the weekly event before continuing.',409);break;}
    let operationStarted = false;
    try {
      if (accountScope || retake || initialFriends || friendScope || eventScope) {
        const me = await cmServerAuthedRequest<{id: string; status: string}>("/users/me", {method: "GET", accessToken: token});
        if (!me || me.id !== subject(token) || !["active", "paused"].includes(me.status)) throw new CmServerError("Your account is unavailable.", 403);
        if (method === "PATCH" || photo || retake || initialFriends || friendScope || eventScope) {
          const status = friendScope && method === "GET"
            ? await getModeGateStatus(token, "friends")
            : await cmServerAuthedRequest<unknown>("/onboarding/status", {method: "GET", accessToken: token});
          if (!validOnboardingStatus(status)) throw new CmServerError("Could not verify onboarding status.", 502);
          if ((photo || (method === "PATCH" && !onboarding) || retake === "dating") && status.onboardingStatus !== "completed") throw new CmServerError("Complete Dating setup before changing this profile.", 409);
          if (retake === "friends" && !status.friends.completed) throw new CmServerError("Complete Friends setup before retaking questions.", 409);
          if (initialFriends && status.friends.completed) throw new CmServerError("Your Friends profile is complete. Use Retake questions to update it.", 409);
          if(friendScope&&!status.friends.completed)throw new CmServerError('Complete Friends setup before continuing.',403);
          if(eventScope&&status.onboardingStatus!=='completed')throw new CmServerError('Complete Dating setup before using weekly events.',403);
        }
        if (photo && method === "PATCH" && (!body || typeof body.s3Key !== "string" || !body.s3Key.startsWith(`users/${subject(token)}/`))) throw new CmServerError("Photo key does not belong to this account.", 400);
        if (path === "users/me/unpause" && me.status === "active") {data = me; err = undefined; break;}
        if(friendScope&&method==='POST') {
          const valid=exploreScope ? validExploreBody(path,body,subject(token)!) : validFriendBody(path==='friend-matches'?'send':path.split('/').at(-1)!,body,subject(token)!);
          if(!valid)throw new CmServerError('Check the friendship action details.',400);
        }
        if(eventScope&&method==='POST'){
          if(path!=='event-week/answers'||!validWeeklyAnswer(body)||!isFriendId(request.headers.get('x-event-week')))throw new CmServerError('Choose a valid answer from the current weekly event.',400);
          const event=await cmServerAuthedRequest<unknown>('/event-week/current',{method:'GET',accessToken:token});
          if(!validWeeklyStatus(event))throw new CmServerError('Could not verify weekly event status.',502);
          if(event.week?.id!==request.headers.get('x-event-week'))throw new CmServerError('The weekly event changed. Refresh before answering.',409);
          const question=event.questions.find(q=>q.id===body.questionId);
          if(!canAnswerWeek(event)||!question||question.userChoice!==null)throw new CmServerError('This question or event has changed. Refresh current status before continuing.',409);
        }
      }
      if (onboarding && method === "POST" && ["profile-basics", "answers/open", "answers/trait", "photos/upload-urls", "photos/complete"].includes(path)) {
        const me = await cmServerAuthedRequest<{id: string; status: string}>("/users/me", {method: "GET", accessToken: token});
        if (!me || me.id !== subject(token) || !["active", "paused"].includes(me.status)) throw new CmServerError("Your account is unavailable.", 403);
        const status = await cmServerAuthedRequest<unknown>("/onboarding/status", {method: "GET", accessToken: token});
        if (!validOnboardingStatus(status)) throw new CmServerError("Could not verify onboarding status.", 502);
        let nextTraitQuestionId = status.nextTraitQuestionId;
        if (path === "answers/trait" && status.onboardingStatus !== "completed" && status.onboardingStep === "photos") {
          // Status exposes a next question only at trait_select. Legacy photo
          // accounts must use the catalog to prove which answer is missing.
          const catalog = await cmServerAuthedRequest<{questions: TraitQuestion[]; nextTraitQuestionId: string | null}>("/onboarding/questions/trait", {method: "GET", accessToken: token});
          if (!catalog || !validTraitCatalog(catalog)) throw new CmServerError("Could not verify questions. Please try again.", 502);
          nextTraitQuestionId = catalog.nextTraitQuestionId;
        }
        if (!datingWriteAllowed(path, {...status, nextTraitQuestionId}, body && typeof body === "object" ? (body as {questionId?: unknown}).questionId : undefined)) throw new CmServerError("Your onboarding has changed. Please resume from your current step.", 409);
      }
      if (!current()) throw new CmServerError("Session temporarily unavailable.", 503);
      operationStarted = true;
      data = await cmServerAuthedRequest(`${onboarding ? "/onboarding/" : "/"}${upstreamPath}${request.nextUrl.search}`, { method, accessToken: token, body, ...(retake ? {timeoutMs:60000} : {}) }); err = undefined; break; }
    catch (e) {
      err = e;
      if (!(e instanceof CmServerError && e.status === 401) || attempt || !current() || (path === "auth/change-password" && operationStarted)) break;
      result = await resolve(undefined, refresh, current, true);
    }
  }
  let response: NextResponse;
  if (!current() || result.kind === "stale" || result.kind === "unavailable") response = reply({ success: false, error: "Session temporarily unavailable.", code: "SESSION_UNAVAILABLE" }, 503);
  else if (result.kind === "invalid") response = reply({ success: false, error: "Not authenticated.", code: "SESSION_INVALID" }, 401);
  else if (err) response = reply({ success: false, error: err instanceof Error ? err.message : "Request failed.", ...(friendScope&&err instanceof CmServerError?friendErrorFields(err.code,err.details):{}), ...(err instanceof CmServerError && err.status === 401 ? { code: "OPERATION_REJECTED" } : {}) }, err instanceof CmServerError ? err.status : 500);
  else { response = reply({ success: true, data }); if (onboarding && path === "status" && subject(token)) response.headers.set("x-onboarding-subject", subject(token)!); }
  if (response.ok && current()) {
    if (onboarding && path === "status" && validOnboardingStatus(data))
      rememberModeCompletion(token, data);
    else if ((onboarding && ["friends/start", "friends/answers", "photos/complete"].includes(path)) ||
             (accountMutation && method === "DELETE"))
      forgetModeCompletion(token);
  }
  if (accountMutation && method === "DELETE" && result.kind === "ok" && !err && current()) {
    invalidate(refresh); response.cookies.delete(AT); response.cookies.delete(RT);
  } else write(response, result, current);
  return response;
  } finally { tracking.release(); }
}
