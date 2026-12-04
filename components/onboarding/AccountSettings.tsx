"use client";

import Link from "next/link";
import {useEffect, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import {useAuth} from "@/hooks/useAuth";
import {authGeneration} from "@/lib/authLifecycle";
import {changeAccountPassword, deleteOwnAccount, preferencesError, savePreferences, unpauseAccount, type AccountProfile} from "@/lib/accountSettings";
import type {Gender} from "@/lib/onboarding";

const labels: Record<Gender,string> = {man:"Man",woman:"Woman",non_binary:"Non-binary"};
const button="rounded-full border border-(--border-subtle) px-5 py-2 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";
const input="w-full min-w-0 rounded-xl border border-(--border-subtle) bg-(--fern-900) p-3 text-(--paper-dim) focus-visible:outline-2 focus-visible:outline-(--sand-300)";

export function AccountSettings({account, datingComplete, busy, onBusyChange, onSaved}: {
  account: AccountProfile; datingComplete: boolean; busy: boolean;
  onBusyChange: (busy: boolean)=>void; onSaved: (account: AccountProfile)=>void;
}) {
  const router=useRouter(), {logout}=useAuth();
  const mounted=useRef(false), running=useRef(false);
  const errorRef=useRef<HTMLParagraphElement>(null), confirmationRef=useRef<HTMLHeadingElement>(null), deleteTrigger=useRef<HTMLButtonElement>(null);
  const wasDeleteOpen=useRef(false);
  const [lookingFor,setLookingFor]=useState<Gender[]>(account.lookingFor ?? []);
  const [minimum,setMinimum]=useState(String(account.agePreferenceMin ?? 18)), [maximum,setMaximum]=useState(String(account.agePreferenceMax ?? 30));
  const [passwordOpen,setPasswordOpen]=useState(false), [currentPassword,setCurrentPassword]=useState(""), [newPassword,setNewPassword]=useState(""), [confirm,setConfirm]=useState("");
  const [deleteOpen,setDeleteOpen]=useState(false), [understood,setUnderstood]=useState(false);
  const [error,setError]=useState<string|null>(null), [message,setMessage]=useState<string|null>(null);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
  useEffect(()=>{
    if(deleteOpen)confirmationRef.current?.focus();
    else if(wasDeleteOpen.current)deleteTrigger.current?.focus();
    wasDeleteOpen.current=deleteOpen;
  },[deleteOpen]);
  const clearSecrets=()=>{setCurrentPassword("");setNewPassword("");setConfirm("");};
  const current=(generation:number)=>mounted.current && generation===authGeneration();
  async function run(action:()=>Promise<AccountProfile|void>, success: string, password=false) {
    if(running.current || busy)return;
    running.current=true;onBusyChange(true);setError(null);setMessage(null);
    const generation=authGeneration();
    try {
      const result=await action();
      if(!current(generation))return;
      if(result){onSaved(result);setLookingFor(result.lookingFor??[]);setMinimum(String(result.agePreferenceMin??18));setMaximum(String(result.agePreferenceMax??30));}
      if(password){clearSecrets();setPasswordOpen(false);}
      setMessage(success);
    } catch(e){if(current(generation))setError(e instanceof Error?e.message:"Could not save your changes.");}
    finally{if(current(generation)){running.current=false;onBusyChange(false);}}
  }
  async function remove() {
    if(running.current || busy || !understood)return;
    running.current=true;onBusyChange(true);setError(null);setMessage(null);
    const result=await deleteOwnAccount(account.id);
    if(!mounted.current || (result.generation!==null && !current(result.generation)))return;
    if(result.error){setError(result.error);running.current=false;onBusyChange(false);return;}
    clearSecrets();
    await logout();
    if(mounted.current && result.generation!==null && authGeneration()===result.generation+1)router.replace("/login");
  }
  const draft={lookingFor,agePreferenceMin:minimum.trim()?Number(minimum):NaN,agePreferenceMax:maximum.trim()?Number(maximum):NaN};
  const invalidPreferences=preferencesError(draft);
  const dirty=JSON.stringify(lookingFor)!==JSON.stringify(account.lookingFor??[]) || Number(minimum)!==account.agePreferenceMin || Number(maximum)!==account.agePreferenceMax;
  return <div className="space-y-6 border-t border-(--border-subtle) pt-6">
    <section aria-labelledby="identity-heading" className="space-y-3">
      <h2 id="identity-heading" className="text-xl text-(--sand-300)">Your identity</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt>Handle</dt><dd className="min-w-0 break-words">{account.displayHandle??"Not assigned yet"}</dd>
        <dt>Gender</dt><dd>{account.gender?labels[account.gender]:"Not set"}</dd>
        <dt>Age</dt><dd>{account.age??"Not set"}</dd>
      </dl>
      <p className="text-sm">Your handle is assigned automatically. Gender and date of birth stay fixed after setup.</p>
    </section>
    {error && <p ref={errorRef} tabIndex={-1} role="alert" className="rounded-xl border border-(--border-subtle) p-3">{error}</p>}
    {message && <p role="status">{message}</p>}
    {account.status==="paused" && account.pausedReason==="inactivity_flags" && <section className="space-y-3" aria-labelledby="pause-heading">
      <h2 id="pause-heading" className="text-xl text-(--sand-300)">Resume your profile</h2>
      <p>Your profile was paused due to inactivity. Similar activity can lead to a ban.</p>
      <button className={button} disabled={busy} onClick={()=>void run(()=>unpauseAccount(account.id),"Your profile is active again.")}>Activate profile</button>
    </section>}
    {datingComplete && <form className="space-y-4" onSubmit={e=>{e.preventDefault();void run(()=>savePreferences(account.id,draft),"Matching preferences saved.");}}>
      <fieldset disabled={busy} className="space-y-4">
        <legend className="text-xl text-(--sand-300)">Matching preferences</legend>
        <p className="text-sm">Changes affect future matching. Existing conversations stay available.</p>
        <fieldset className="space-y-2"><legend>Looking for</legend>
          {(Object.keys(labels) as Gender[]).map(g=><label key={g} className="mr-4 inline-flex items-center gap-2"><input type="checkbox" checked={lookingFor.includes(g)} onChange={()=>setLookingFor(prev=>prev.includes(g)?prev.filter(x=>x!==g):[...prev,g])}/>{labels[g]}</label>)}
        </fieldset>
        <div className="grid grid-cols-2 gap-3"><label>Minimum age<input className={input} type="number" min={16} max={120} step={1} value={minimum} onChange={e=>setMinimum(e.target.value)}/></label><label>Maximum age<input className={input} type="number" min={16} max={120} step={1} value={maximum} onChange={e=>setMaximum(e.target.value)}/></label></div>
        {invalidPreferences && <p className="text-sm">{invalidPreferences}</p>}
        <button className={button} type="submit" disabled={!dirty || !!invalidPreferences}>Save preferences</button>
      </fieldset>
    </form>}
    <section aria-labelledby="security-heading" className="space-y-4">
      <h2 id="security-heading" className="text-xl text-(--sand-300)">Account security</h2>
      {!passwordOpen?<button className={button} disabled={busy} aria-expanded={false} onClick={()=>{setError(null);setMessage(null);setPasswordOpen(true);}}>Change password</button>:<form className="space-y-3" onSubmit={e=>{e.preventDefault();void run(()=>changeAccountPassword(account.id,currentPassword,newPassword,confirm),"Password changed. You are still signed in.",true);}}>
        <fieldset disabled={busy} className="space-y-3"><legend>Change password</legend>
          <p className="text-sm">Use at least 8 characters, an uppercase letter, a number and a special character.</p>
          <label className="block">Current password<input className={input} type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label>
          <label className="block">New password<input className={input} type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></label>
          <label className="block">Confirm new password<input className={input} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
          <div className="flex flex-wrap gap-3"><button className={button} type="submit" disabled={!currentPassword || !newPassword || !confirm}>Save password</button><button className={button} type="button" onClick={()=>{clearSecrets();setPasswordOpen(false);setError(null);}}>Cancel password change</button></div>
        </fieldset>
      </form>}
      <button ref={deleteTrigger} className={button} disabled={busy || deleteOpen} aria-expanded={deleteOpen} aria-controls="delete-confirmation" onClick={()=>{setError(null);setMessage(null);setUnderstood(false);setDeleteOpen(true);}}>Delete account</button>
      {deleteOpen && <section id="delete-confirmation" aria-labelledby="delete-heading" className="space-y-4 rounded-xl border border-(--border-strong) p-4">
        <h3 ref={confirmationRef} tabIndex={-1} id="delete-heading" className="text-lg text-(--sand-300)">Permanently delete your account?</h3>
        <p>Your account, matches, conversations and photos will be permanently erased. This cannot be undone.</p>
        <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" disabled={busy} checked={understood} onChange={e=>setUnderstood(e.target.checked)}/>I understand this cannot be undone.</label>
        <div className="flex flex-wrap gap-3"><button className={button} disabled={busy || !understood} onClick={()=>void remove()}>Delete permanently</button><button className={button} disabled={busy} onClick={()=>{setDeleteOpen(false);setError(null);}}>Cancel deletion</button></div>
      </section>}
    </section>
    <p><Link href="/contact" className="underline">Feedback &amp; support</Link></p>
    {busy && <p role="status">Account action in progress...</p>}
  </div>;
}
