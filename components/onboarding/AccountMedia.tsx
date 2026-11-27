"use client";
/* eslint-disable @next/next/no-img-element -- Signed own photos must bypass the shared image optimizer cache. */
import {useEffect,useRef,useState,useSyncExternalStore} from "react";
import {useRouter} from "next/navigation";
import {authGeneration} from "@/lib/authLifecycle";
import {getOwnPhotos,replaceOwnPhoto,type OwnPhoto} from "@/lib/profileMedia";
import {retakeOwner,type RetakeMode,type RetakeSnapshot} from "@/lib/retakeState";
import {PhotoCropModal} from "./PhotoCropModal";
const button="rounded-full border border-(--border-subtle) px-4 py-2 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";
export function retakeMessage(state: RetakeSnapshot,mode: RetakeMode) {
  const name=mode==="dating"?"Dating":"Friends";
  if(state.kind==="pending")return `Updating your ${name} questions...`;
  if(state.kind==="saved")return `Your ${name} questions were updated.`;
  if(state.kind==="uncertain")return "The update could not be confirmed. Your current mode remains available. Wait before retrying.";
  if(state.kind==="failed")return state.error??"Your update failed. Your current mode remains available.";
  return "Fresh answers update your pitch for future matches. Existing conversations stay available.";
}
function RetakeTile({subject,mode,origin,busy}:{subject:string;mode:RetakeMode;origin:RetakeMode;busy:boolean}) {
  const router=useRouter();
  const [owner]=useState(()=>retakeOwner(subject,authGeneration(),mode));
  const state=useSyncExternalStore(owner.subscribe,owner.snapshot,owner.serverSnapshot);
  return <section className="space-y-3"><h3 className="text-lg text-(--sand-300)">{mode==="dating"?"Dating":"Friends"} questions</h3><p role={state.kind==="failed"||state.kind==="uncertain"?"alert":"status"}>{retakeMessage(state,mode)}</p><button disabled={busy} className={button} onClick={()=>router.push(`/onboarding/retake/${mode}?from=${origin}`)}>{state.kind==="pending"||state.kind==="uncertain"?"View update":`Retake ${mode==="dating"?"Dating":"Friends"} questions`}</button></section>;
}
function OwnPhotos({subject,busy,onBusyChange}:{subject:string;busy:boolean;onBusyChange:(busy:boolean)=>void}) {
  const [photos,setPhotos]=useState<OwnPhoto[]>([]),[loading,setLoading]=useState(true),[version,setVersion]=useState(0),[error,setError]=useState<string|null>(null),[message,setMessage]=useState<string|null>(null);
  const [candidate,setCandidate]=useState<{file:File;position:number;id:number}|null>(null),[draft,setDraft]=useState<{blob:Blob;position:number}|null>(null),[broken,setBroken]=useState<number[]>([]);
  const mounted=useRef(false),recovery=useRef(false),sequence=useRef(0),running=useRef(false),controller=useRef<AbortController|null>(null),picker=useRef<HTMLInputElement>(null),picked=useRef(1);
  useEffect(()=>{const guard=sequence,upload=controller;mounted.current=true;return()=>{mounted.current=false;guard.current++;upload.current?.abort();};},[]);
  useEffect(()=>{
    let active=true;const generation=authGeneration();
    void Promise.resolve().then(async()=>{
      if(!active||generation!==authGeneration())return;
      try{const rows=await getOwnPhotos(subject);if(active&&generation===authGeneration()){setPhotos(rows);setBroken([]);setError(null);setLoading(false);}}
      catch(e){if(active&&generation===authGeneration()){setError(e instanceof Error?e.message:"Could not load photos.");setLoading(false);}}
    });
    return()=>{active=false;};
  },[subject,version]);
  async function update(blob:Blob,position:number) {
    if(running.current)return;running.current=true;onBusyChange(true);setError(null);setMessage(null);
    const generation=authGeneration(),id=sequence.current;
    const current=()=>mounted.current&&generation===authGeneration()&&id===sequence.current;
    controller.current=new AbortController();
    const result=await replaceOwnPhoto(subject,position,blob,current,controller.current.signal);
    if(!current())return;
    if(result.photos){setPhotos(result.photos);setBroken([]);recovery.current=false;}
    if(result.acknowledged){setDraft(null);setMessage("Photo updated. Only you can see it until a mutual reveal.");}
    setError(result.error);running.current=false;onBusyChange(false);
  }
  return <section aria-labelledby="own-photos-heading" className="space-y-4"><h2 id="own-photos-heading" className="text-xl text-(--sand-300)">Your photos</h2><p>Only you can see these until a mutual reveal.</p>
    {loading?<p role="status">Loading photos...</p>:<div className="grid grid-cols-3 gap-2">{([1,2,3] as const).map(position=>{const photo=photos.find(p=>p.position===position);return <div key={position} className="min-w-0 space-y-2">{photo&&!broken.includes(position)?<img src={photo.photoUrl} alt={`Your photo ${position}`} className="aspect-3/4 w-full rounded-xl object-cover" onError={()=>{if(!recovery.current){recovery.current=true;setVersion(v=>v+1);}else{setBroken(old=>old.includes(position)?old:[...old,position]);setError("Could not load a photo. Refresh photos to try again.");}}}/>:<div className="flex aspect-3/4 items-center justify-center rounded-xl border border-(--border-subtle) text-center text-sm">{broken.includes(position)||error?"Photo unavailable":"No photo"}</div>}<button className={button} disabled={busy} aria-label={`Change photo ${position}`} onClick={()=>{picked.current=position;picker.current?.click();}}>Change</button></div>;})}</div>}
    {/* Signed own-photo URLs come from the authenticated server. */}
    <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(!file||busy)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setError("Choose a JPEG, PNG or WebP image.");return;}const id=++sequence.current;setError(null);setMessage(null);setCandidate({file,position:picked.current,id});onBusyChange(true);}}/>
    {candidate&&<PhotoCropModal key={candidate.id} file={candidate.file} onClose={()=>{sequence.current++;setCandidate(null);onBusyChange(false);}} onReplace={()=>{sequence.current++;setCandidate(null);onBusyChange(false);picker.current?.click();}} onConfirm={blob=>{if(candidate.id!==sequence.current||!mounted.current)return;const position=candidate.position;sequence.current++;setCandidate(null);setDraft({blob,position});void update(blob,position);}}/>}
    {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
    <div className="flex flex-wrap gap-3"><button className={button} disabled={busy} onClick={()=>{recovery.current=false;setLoading(true);setVersion(v=>v+1);}}>Refresh photos</button>{draft&&error&&<button className={button} disabled={busy} onClick={()=>void update(draft.blob,draft.position)}>Retry photo update</button>}</div>
  </section>;
}
export function AccountMedia({subject,dating,friends,origin,busy,onBusyChange}:{subject:string;dating:boolean;friends:boolean;origin:RetakeMode;busy:boolean;onBusyChange:(busy:boolean)=>void}) {
  return <div className="space-y-6 border-t border-(--border-subtle) pt-6">{dating&&<OwnPhotos subject={subject} busy={busy} onBusyChange={onBusyChange}/>}<h2 className="text-xl text-(--sand-300)">Your questions</h2>{dating&&<RetakeTile subject={subject} mode="dating" origin={origin} busy={busy}/>} {friends&&<RetakeTile subject={subject} mode="friends" origin={origin} busy={busy}/>}</div>;
}
