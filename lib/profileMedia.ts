import {authGeneration,sessionJson} from "./authLifecycle";
import {invalidateYouPhotos,loadYouPhotos} from "./youCache";
import {validFriendsCatalog, type OpenQuestion} from "./onboarding";
import type {RetakeMode,RetakeOutcome} from "./retakeState";

export interface OwnPhoto {position: 1|2|3; photoUrl: string; expiresIn: number}
export function validMediaUrl(value: unknown): value is string {
  if(typeof value!=="string")return false;
  try{const url=new URL(value);return ["http:","https:"].includes(url.protocol) && !url.username && !url.password;}catch{return false;}
}
async function request(subject: string,path: string,method: "GET"|"POST"|"PATCH",body?: unknown,onboarding=false) {
  return sessionJson(`/api/${onboarding?"onboarding":"cm"}/${path}`,{method,headers:{"Content-Type":"application/json",[onboarding?"x-onboarding-subject":"x-account-subject"]:subject},...(body===undefined?{}:{body:JSON.stringify(body)})});
}
function dataFrom(response: Response,json: {success?: boolean;data?: unknown;error?: unknown}|null) {
  if(!response.ok || json?.success!==true)throw Object.assign(new Error(typeof json?.error==="string"?json.error:"Could not complete the request. Please try again."),{status:response.status});
  return json.data;
}
export async function getRetakeQuestions(subject: string,mode: RetakeMode): Promise<(OpenQuestion & {answerText?:string})[]> {
  const {response,json}=await request(subject,mode==="dating"?"questions/open?edit=1":"friends/questions?edit=1","GET",undefined,true);
  const data=dataFrom(response,json) as {questions:OpenQuestion[]};
  if(mode==="friends" && !validFriendsCatalog(data))throw new Error("Could not verify the questions. Please try again.");
  const draft = (data as {answers?: {questionKey:string;answerText:string}[]}).answers;
  if (draft !== undefined && (!Array.isArray(draft) || draft.some(a=>typeof a?.answerText !== "string" || typeof a?.questionKey !== "string"))) throw new Error("Could not load your draft.");
  if(mode==="dating") return [{key:"pitch_yourself",text:"Pitch yourself",answerText:draft?.find(a=>a.questionKey==="pitch_yourself")?.answerText}];
  return data.questions.map(q => ({...q, answerText: draft?.find(a=>a.questionKey===q.key)?.answerText}));
}
export async function submitRetake(subject: string,mode: RetakeMode,answers: {questionKey: string;answerText: string}[]): Promise<RetakeOutcome> {
  const cleaned=mode==="dating" ? answers : answers.map(a=>({questionKey:a.questionKey,answerText:a.answerText.trim()}));
  if(mode==="dating") {
    if(cleaned.length!==1 || cleaned[0].questionKey!=="pitch_yourself" || cleaned[0].answerText.trim().length<20 || cleaned[0].answerText.length>250) return {error:"Write a pitch of 20 to 250 characters."};
  } else if(cleaned.length!==3 || new Set(cleaned.map(a=>a.questionKey)).size!==3 || cleaned.some(a=>!a.questionKey || a.questionKey.length>64 || !a.answerText || a.answerText.length>2000))return {error:"Choose three questions and answer each one (up to 2000 characters)."};
  try {
    const {response,json}=await request(subject,`retake/${mode}`,"POST",{answers:cleaned},true);
    if(!response.ok || json?.success!==true)return {error:typeof json?.error==="string"?json.error:"The update could not be confirmed.",uncertain:[502,504].includes(response.status)||json?.code==="SESSION_UNAVAILABLE"};
    const valid=mode==="dating"?json.data?.onboardingStep==="completed":json.data?.status==="completed";
    return valid?{error:null}:{error:"The update could not be confirmed.",uncertain:true};
  } catch{return {error:"The update could not be confirmed. Your account remains available.",uncertain:true};}
}
export async function getOwnPhotos(subject: string): Promise<OwnPhoto[]> {
  const {response,json}=await request(subject,"users/me/photos","GET");
  const data=dataFrom(response,json) as {photos:OwnPhoto[]};
  const seen=new Set<number>();
  if(!data || !Array.isArray(data.photos) || !data.photos.every(photo=>photo && [1,2,3].includes(photo.position) && !seen.has(photo.position) && !!seen.add(photo.position) && validMediaUrl(photo.photoUrl) && Number.isFinite(photo.expiresIn) && photo.expiresIn>0))throw new Error("Could not verify your photos. Please refresh them.");
  return data.photos;
}
export async function replaceOwnPhoto(subject: string,position: number,blob: Blob,current: ()=>boolean,signal?: AbortSignal): Promise<{acknowledged: boolean;photos: OwnPhoto[]|null;error: string|null}> {
  const generation=authGeneration();
  let acknowledged=false, confirming=false;
  try {
    if(![1,2,3].includes(position) || blob.type!=="image/jpeg")throw new Error("Choose a JPEG crop for a valid photo slot.");
    if(!current())throw new Error("Your session changed.");
    const allocated=await request(subject,`users/me/photos/${position}/upload-url`,"POST",{});
    const allocation=dataFrom(allocated.response,allocated.json) as {s3Key:string;uploadUrl:string};
    if(!allocation || typeof allocation.s3Key!=="string" || !allocation.s3Key.startsWith(`users/${subject}/`) || !validMediaUrl(allocation.uploadUrl))throw new Error("Could not verify the photo upload.");
    if(!current())throw new Error("Your session changed.");
    const uploaded=await fetch(allocation.uploadUrl,{method:"PUT",body:blob,headers:{"Content-Type":"image/jpeg"},credentials:"omit",referrerPolicy:"no-referrer",signal});
    if(!uploaded.ok)throw new Error("Photo upload failed. Please try again.");
    if(!current())throw new Error("Your session changed.");
    confirming=true;
    const saved=await request(subject,`users/me/photos/${position}`,"PATCH",{s3Key:allocation.s3Key});
    dataFrom(saved.response,saved.json);acknowledged=true;
    if(generation===authGeneration())invalidateYouPhotos(subject,generation);
    if(!current())throw new Error("Your session changed.");
    const photos=await loadYouPhotos(subject,generation,()=>getOwnPhotos(subject));
    if(!photos)throw new Error("Your session changed.");
    return {acknowledged,photos,error:null};
  } catch(e){
    if(confirming&&!acknowledged&&generation===authGeneration())invalidateYouPhotos(subject,generation);
    return {acknowledged,photos:null,error:acknowledged?"Photo saved, but pictures could not be refreshed. Refresh photos to check.":e instanceof Error?e.message:"Photo update could not be confirmed. Refresh photos before retrying."};
  }
}
