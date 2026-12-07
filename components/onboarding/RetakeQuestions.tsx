"use client";
import {useEffect,useRef,useState,useSyncExternalStore} from "react";
import {useRouter} from "next/navigation";
import {useWizardSteps} from "@/hooks/useWizardSteps";
import {authGeneration} from "@/lib/authLifecycle";
import {getRetakeQuestions,submitRetake} from "@/lib/profileMedia";
import {retakeOwner,type RetakeMode} from "@/lib/retakeState";
import type {OpenQuestion} from "@/lib/onboarding";
import {retakeMessage} from "./AccountMedia";
const button="rounded-full border border-(--border-subtle) px-5 py-3 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";
export function RetakeQuestions({subject,mode,returnPath}:{subject:string;mode:RetakeMode;returnPath:string}) {
  const router = useRouter();
  const {step, advance, back, leave} = useWizardSteps();
  const [owner]=useState(()=>retakeOwner(subject,authGeneration(),mode));
  const state=useSyncExternalStore(owner.subscribe,owner.snapshot,owner.serverSnapshot);
  const [confirmed,setConfirmed]=useState(false),[questions,setQuestions]=useState<OpenQuestion[]>([]),[selected,setSelected]=useState<string[]>([]),[answers,setAnswers]=useState<Record<string,string>>({}),[error,setError]=useState<string|null>(null),[version,setVersion]=useState(0),[retryReady,setRetryReady]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null),textarea=useRef<HTMLTextAreaElement>(null);
  useEffect(()=>{if(state.kind!=="uncertain"||!state.retryAt)return;const timer=setTimeout(()=>setRetryReady(true),Math.max(0,state.retryAt-Date.now()));return()=>clearTimeout(timer);},[state]);
  useEffect(()=>{if(step>=0)textarea.current?.focus();else if(confirmed)heading.current?.focus();},[step,confirmed]);
  useEffect(()=>{if(!confirmed)return;let active=true;const generation=authGeneration();void getRetakeQuestions(subject,mode).then(rows=>{if(!active||generation!==authGeneration())return;setQuestions(rows);setError(null);},e=>{if(active&&generation===authGeneration())setError(e instanceof Error?e.message:"Could not load questions.");});return()=>{active=false;};},[confirmed,subject,mode,version]);
  async function finish() {
    const generation = authGeneration();
    setRetryReady(false);
    const result = await owner.submit(() => submitRetake(subject, mode, selected.map(questionKey => ({
      questionKey, answerText: answers[questionKey] ?? "",
    }))));
    if (result.kind === "saved" && generation === authGeneration())
      leave(() => router.replace(returnPath));
  }
  const pending=state.kind==="pending",saved=state.kind==="saved",locked=state.kind==="uncertain"&&!retryReady;
  const question=questions.find(q=>q.key===selected[step]);
  return <main className="min-h-screen bg-(--fern-800) px-6 py-10 text-(--paper-dim)"><div className="mx-auto max-w-xl space-y-5 rounded-3xl border border-(--border-subtle) bg-(--fern-700) p-6 sm:p-8">
    <button className="inline-block underline" onClick={() => leave(() => router.replace(returnPath))}>Return to account</button><h1 ref={heading} tabIndex={-1} className="text-3xl text-(--sand-300)">Retake {mode==="dating"?"Dating":"Friends"} questions</h1>
    <p role={state.kind==="failed"||state.kind==="uncertain"?"alert":"status"}>{retakeMessage(state,mode)}</p>
    {state.kind==="uncertain"&&<p>No new update will be sent automatically. You can return to your account and retry later.</p>}
    {!pending&&!saved&&!confirmed&&<><p>Fresh answers update your pitch for future matches. Your current matches and conversations stay available.</p><button className={button} disabled={locked} onClick={()=>{if(owner.reset()){setRetryReady(false);setConfirmed(true);}}}>Begin retake</button></>}
    {saved&&<button className={button} onClick={()=>{if(owner.reset()){setConfirmed(false);setQuestions([]);setSelected([]);setAnswers({});leave(() => {});}}}>Start another retake</button>}
    {confirmed&&!pending&&!saved&&<>{error&&<p role="alert">{error}</p>}{!questions.length?<><p>Loading questions...</p>{error&&<button className={button} onClick={()=>setVersion(v=>v+1)}>Retry questions</button>}</>:step<0?<><p>Choose three questions ({selected.length}/3).</p>{questions.map(q=><label key={q.key} className="flex gap-3 rounded-xl border border-(--border-subtle) p-3"><input type="checkbox" checked={selected.includes(q.key)} disabled={!selected.includes(q.key)&&selected.length===3} onChange={()=>setSelected(old=>old.includes(q.key)?old.filter(k=>k!==q.key):old.length<3?[...old,q.key]:old)}/>{q.text}</label>)}<button className={button} disabled={selected.length!==3} onClick={advance}>Continue</button></>:question&&<><p>Question {step+1} of 3</p><label className="block" htmlFor="retake-answer">{question.text}</label><textarea ref={textarea} id="retake-answer" maxLength={2000} className="min-h-40 w-full rounded-xl border border-(--border-subtle) bg-(--fern-900) p-3" value={answers[question.key]??""} onChange={e=>setAnswers(old=>({...old,[question.key]:e.target.value}))}/><p>{(answers[question.key]??"").length}/2000</p><div className="flex flex-wrap gap-3"><button className={button} onClick={back}>Back</button><button className={button} disabled={locked||!(answers[question.key]??"").trim()} onClick={()=>{if(step<2)advance();else void finish();}}>{step===2?"Update questions":"Continue"}</button></div></>}</>}
  </div></main>;
}
