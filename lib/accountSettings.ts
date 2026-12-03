import {authGeneration, beginAuthTransition, endAuthTransition, sessionJson} from "./authLifecycle";
import {clearExploreData} from './exploreStore';
import {stopChatSocket, reconnectChatSocket} from "./socket";
import {validatePassword} from "./passwordValidation";
import type {Gender} from "./onboarding";

export interface AccountProfile {
  id: string;
  displayHandle: string | null;
  status: "active" | "paused" | "suspended" | "deleted";
  profileStatus: "pending" | "ready" | "failed";
  admissionStatus: "admitted" | "pending_clearance" | "on_pause";
  pausedReason: "inactivity_flags" | "absence" | null;
  gender: Gender | null;
  lookingFor: Gender[] | null;
  age: number | null;
  agePreferenceMin: number | null;
  agePreferenceMax: number | null;
  waitlisted: boolean;
}
export interface Preferences {lookingFor: Gender[]; agePreferenceMin: number; agePreferenceMax: number}
const genders = ["man", "woman", "non_binary"];
export function validAccountProfile(value: unknown): value is AccountProfile {
  if (!value || typeof value !== "object") return false;
  const a = value as AccountProfile;
  return typeof a.id === "string" && !!a.id && (a.displayHandle === null || typeof a.displayHandle === "string") &&
    ["active","paused","suspended","deleted"].includes(a.status) && ["pending","ready","failed"].includes(a.profileStatus) &&
    ["admitted","pending_clearance","on_pause"].includes(a.admissionStatus) && [null,"inactivity_flags","absence"].includes(a.pausedReason) &&
    (a.gender === null || genders.includes(a.gender)) && (a.lookingFor === null || (Array.isArray(a.lookingFor) && a.lookingFor.every(g => genders.includes(g)))) &&
    (a.age === null || (Number.isInteger(a.age) && a.age >= 0)) &&
    [a.agePreferenceMin, a.agePreferenceMax].every(n => n === null || (Number.isInteger(n) && n >= 16 && n <= 120)) && typeof a.waitlisted === "boolean";
}
export function preferencesError(draft: Preferences): string | null {
  if (!draft.lookingFor.length || new Set(draft.lookingFor).size !== draft.lookingFor.length || draft.lookingFor.some(g => !genders.includes(g))) return "Choose at least one gender preference.";
  if (![draft.agePreferenceMin, draft.agePreferenceMax].every(n => Number.isInteger(n) && n >= 16 && n <= 120)) return "Choose whole-number ages between 16 and 120.";
  if (draft.agePreferenceMin > draft.agePreferenceMax) return "Minimum age must not exceed maximum age.";
  return null;
}
async function accountRequest(subject: string, path: string, method: "POST" | "PATCH", body: unknown) {
  const {response,json} = await sessionJson(`/api/cm/${path}`, {method, headers:{"Content-Type":"application/json","x-account-subject":subject}, body:JSON.stringify(body)});
  if (!response.ok || json?.success !== true) throw new Error(typeof json?.error === "string" ? json.error : "Could not save your changes. Please try again.");
  return json.data;
}
function confirmedProfile(subject: string, data: unknown): AccountProfile {
  if (!validAccountProfile(data) || data.id !== subject) throw new Error("Could not verify your saved account. Refresh status to check.");
  return data;
}
export async function savePreferences(subject: string, draft: Preferences) {
  const error=preferencesError(draft); if(error) throw new Error(error);
  const {lookingFor, agePreferenceMin, agePreferenceMax}=draft;
  return confirmedProfile(subject, await accountRequest(subject,"users/me","PATCH",{lookingFor,agePreferenceMin,agePreferenceMax}));
}
export async function unpauseAccount(subject: string) {
  return confirmedProfile(subject, await accountRequest(subject,"users/me/unpause","POST",{}));
}
export async function changeAccountPassword(subject: string, currentPassword: string, newPassword: string, confirm: string) {
  if (!currentPassword) throw new Error("Enter your current password.");
  const error=validatePassword(newPassword); if(error) throw new Error(error);
  if (newPassword !== confirm) throw new Error("Passwords do not match.");
  const data=await accountRequest(subject,"auth/change-password","POST",{currentPassword,newPassword});
  if (data?.updated !== true) throw new Error("Could not confirm your password change. Please try signing in before retrying.");
}
export async function deleteOwnAccount(subject: string): Promise<{generation: number | null; error: string | null}> {
  const ticket=await beginAuthTransition();
  if (ticket === null) return {generation:null,error:"Another session change is in progress."};
  stopChatSocket();
  let invalid=false, deleted=false;
  try {
    const response=await fetch("/api/cm/users/me",{method:"DELETE",cache:"no-store",headers:{"x-account-subject":subject}});
    const json=await response.json().catch(()=>null);
    if (authGeneration() !== ticket) return {generation:ticket,error:"Your session changed."};
    invalid=response.status === 401 && json?.code === "SESSION_INVALID";
    if (!response.ok || json?.success !== true) return {generation:ticket,error:typeof json?.error === "string" ? json.error : "Could not confirm deletion. Refresh status before retrying."};
    deleted=true;clearExploreData();
    return {generation:ticket,error:null};
  } catch {return {generation:ticket,error:"Could not confirm deletion. Refresh status before retrying."};}
  finally {
    endAuthTransition(ticket);
    if (invalid && typeof window !== "undefined") window.dispatchEvent(new Event("cm-session-invalid"));
    else if (!deleted && authGeneration() === ticket) {
      try {
        const {response,json}=await sessionJson("/api/cm/users/me");
        if(authGeneration()===ticket && response.ok && json?.success===true && json.data?.id===subject && ["active","paused"].includes(json.data?.status)) {
          if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent("cm-account-session-restored",{detail:{subject,generation:ticket}}));
          reconnectChatSocket();
        }
      } catch {/* Retain the original failure; an unverified session stays paused. */}
    }
  }
}
