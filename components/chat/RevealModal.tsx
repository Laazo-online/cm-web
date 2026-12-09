"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { avatarForHandle } from "@/lib/avatars";
import type { RevealedPhoto } from "@/lib/chatApi";
import type { ModerationAction, ThreadActionState } from "@/lib/threadActions";

const primary = "rounded-full lz-primary px-5 py-3 font-semibold disabled:opacity-40";
const secondary = "rounded-full border border-(--hairline-strong) bg-(--surface) px-5 py-3 font-semibold disabled:opacity-40";

function PhotoCarousel({ photos, onImageError }: { photos: RevealedPhoto[]; onImageError: (url: string) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const select = (i: number) => {
    if (track.current) track.current.scrollTo({ left: track.current.clientWidth * i });
  };
  return (
    <section aria-label="Revealed photos">
      <div className="relative">
      <div ref={track} tabIndex={0} className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl [scrollbar-width:none]"
        onScroll={(e) => { const el = e.currentTarget; if (el.clientWidth) setIndex(Math.round(el.scrollLeft / el.clientWidth)); }}>
        {photos.map((photo, i) => (
          // Signed private photos must bypass shared image optimization.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={photo.position} src={photo.photoUrl} alt={`Profile photo ${i + 1} of ${photos.length}`}
            referrerPolicy="no-referrer" onError={() => onImageError(photo.photoUrl)}
            className="aspect-[3/4] w-full flex-none snap-start object-cover" />
        ))}
      </div>
      {photos.length > 1 && [-1, 1].map(step => {
        const previous = step === -1;
        const Icon = previous ? CaretLeftIcon : CaretRightIcon;
        return (
          <button key={step} type="button" aria-label={previous ? "Previous photo" : "Next photo"}
            onClick={() => select((index + step + photos.length) % photos.length)}
            className={`absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-(--accent) ${previous ? "left-1" : "right-1"}`}>
            <span className="grid size-8 place-items-center rounded-full bg-slate-950/75 text-white">
              <Icon size={18} weight="bold" />
            </span>
          </button>
        );
      })}
      </div>
      {photos.length > 1 && <div className="flex justify-center">
        {photos.map((photo, i) => (
          <button type="button" key={photo.position} aria-label={`Show photo ${i + 1}`} aria-current={index === i || undefined}
            className="grid h-10 min-w-7 place-items-center" onClick={() => select(i)}>
            <span className={`h-1.5 rounded-full ${index === i ? "w-[18px] bg-(--accent)" : "w-1.5 bg-(--smoke-dim)"}`} />
          </button>
        ))}
      </div>}
    </section>
  );
}

function ConfirmReveal({ name, disabled, onCancel, onConfirm }: {
  name: string;
  disabled: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = sheet.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog ref={sheet} aria-label="Show them you?" onCancel={(event) => {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }} onClick={(event) => {
      if (event.target === event.currentTarget) onCancel();
    }} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl bg-(--surface) p-0 text-(--text) backdrop:bg-black/60">
      <div className="space-y-3 px-6 pt-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        <h2 className="text-2xl">Show them you?</h2>
        <p className="text-sm leading-relaxed text-(--text-muted)">Your photos unlock for {name} only when they reveal too. Once you’re in, you’re in. No taking it back.</p>
        <button className={secondary + " mt-2 w-full"} onClick={onCancel}>Keep things as they are</button>
        <button className={primary + " w-full"} disabled={disabled} onClick={onConfirm}>Reveal my photos</button>
      </div>
    </dialog>
  );
}

export function RevealModal({ state, name, handle, onClose, onConsent, onRefresh, onRefreshPhotos, onImageError, onModerate, canSend }: {
  state: ThreadActionState;
  name: string;
  handle: string;
  onClose: () => void;
  onConsent: () => void;
  onRefresh: () => void;
  onRefreshPhotos: () => void;
  onImageError: (url: string) => void;
  onModerate: (kind: ModerationAction) => void;
  canSend: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current?.focus({ preventScroll: true });
  }, []);
  const status = state.status;
  const consentDisabled = !canSend || !!state.busy || !!state.statusError || (!!state.uncertain && !state.retryAllowed);
  // Mirror the app’s immediate consent feedback. Only the server can unlock photos.
  const selfReady = status?.selfReady || state.busy === "consent";
  const uncertain = state.uncertain === "consent" && !selfReady;
  return (
    <section aria-label="Mutual reveal" onKeyDown={(event) => {
      if (event.key === "Escape" && !confirm) onClose();
    }} className="absolute inset-0 flex flex-col bg-(--bg) text-(--text)">
      <header className="relative flex h-16 shrink-0 items-center border-b border-(--hairline) px-4">
        <button ref={back} type="button" aria-label="Back to chat" onClick={onClose}
          className="z-10 inline-flex h-11 items-center gap-2 rounded-full border border-(--hairline-strong) px-4 font-semibold hover:bg-(--surface) focus-visible:outline-2 focus-visible:outline-(--accent)">
          <ArrowLeftIcon size={20} weight="bold" /> Back
        </button>
        <h1 className="pointer-events-none absolute inset-x-0 text-center font-mono text-xs tracking-[0.16em] uppercase">Mutual reveal</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-lg px-6 pb-10">
        {state.statusError && <div role="alert" className="my-4">{state.statusError} <button className="underline" onClick={onRefresh} disabled={state.checkingStatus}>Try again</button></div>}
        {!status ? <p role="status" className="py-16 text-center">{state.checkingStatus ? "Checking reveal status…" : "Reveal status unavailable."}</p>
        : status.revealed ? <section className="space-y-5 pt-4">
          <h2 className="text-[32px] leading-tight tracking-tight">This is {name}.</h2>
          {state.loadingPhotos && <p role="status">Loading photos…</p>}
          {state.photoError && <p role="alert">{state.photoError} <button className="underline" disabled={state.loadingPhotos} onClick={onRefreshPhotos}>Try again</button></p>}
          {state.photos?.length === 0 && <p>Their photos aren’t available.</p>}
          {!!state.photos?.length && <PhotoCarousel photos={state.photos} onImageError={onImageError}/>}
        </section>
        : <section className="space-y-6 pt-6">
          <div className="flex flex-col items-center gap-4 border-b border-(--hairline) pb-6">
            <div className={`rounded-full border p-[5px] ring-8 ${status.otherReady ? "border-(--accent)/50 ring-(--accent)/10" : "border-(--hairline-strong) ring-white/5"}`}>
              <Image width={112} height={112} src={avatarForHandle(handle)} alt="" className="rounded-full" />
            </div>
            <span className="text-lg font-semibold">{name}</span>
          </div>
          <div className="text-center" aria-live="polite">
            <h2 className="text-[32px] leading-tight tracking-tight">{uncertain ? "Checking your reveal." : status.otherReady ? (selfReady ? "Any second now…" : `${name} said yes.`) : selfReady ? "Your side is done." : "Ready to be seen?"}</h2>
            <p className="mx-auto mt-2 max-w-[300px] text-sm leading-relaxed text-(--text-muted)">{uncertain ? "Check your status to see whether your choice was saved." : status.otherReady ? (selfReady ? "Both of you are in. Loading photos." : "They’re waiting on the other side of the blur. One tap and you see each other.") : selfReady ? `${name} still has to say yes. We’ll make it obvious when they do.` : "Photos unlock only when you both choose it. Reveal yours, and nothing shows until they do the same."}</p>
          </div>
          <div className="divide-y divide-(--hairline) rounded-2xl border border-(--hairline) bg-(--surface) px-5">
            {[{ person: name, ready: status.otherReady }, { person: "You", ready: selfReady }].map(({ person, ready }, i) =>
              <div key={i} className="flex items-center justify-between gap-3 py-4">
                <div><p className="font-semibold">{person}</p><p className="mt-1 flex items-center gap-2 text-(--text-muted)"><span className={`size-2 rounded-full ${ready ? "bg-(--focus)" : "bg-(--text-faint)"}`}/>{ready ? "Revealed" : i === 1 && uncertain ? "Unconfirmed" : "Not yet"}</p></div>
                {i === 1 && !ready && <button className={primary} disabled={consentDisabled} onClick={() => setConfirm(true)}>{state.busy === "consent" ? "Confirming…" : "Reveal"}</button>}
              </div>)}
          </div>
          {state.actionError && <p role="alert">{state.actionError} {state.uncertain === "consent" && <button className="underline" onClick={onRefresh}>Check status</button>}</p>}
          <p className="text-center text-xs text-(--text-muted)">Neither of you sees anything until both of you have revealed.</p>
        </section>}
        {status && <div className="mt-8 grid gap-3 border-t border-(--hairline) pt-6">
          <button className={secondary} disabled={!!state.busy} onClick={() => onModerate("unmatch")}>Unmatch</button>
          <button className={secondary + " border-(--danger)/35 text-(--danger)"} disabled={!!state.busy} onClick={() => onModerate("report")}>Report &amp; block</button>
        </div>}
      </div>
      </div>
      {confirm && status && !selfReady && !status.revealed && (
        <ConfirmReveal name={name} disabled={consentDisabled} onCancel={() => setConfirm(false)}
          onConfirm={() => { setConfirm(false); onConsent(); }} />
      )}
    </section>
  );
}
