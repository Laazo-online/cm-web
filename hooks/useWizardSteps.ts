"use client";
import { useEffect, useRef, useState } from "react";

// Each mounted flow owns its history entries. Store only the step index so
// answers, email addresses and verification details stay out of history.
let nextFlowId = 0;

export function useWizardSteps() {
  const [step, setStep] = useState(-1);
  const owner = useRef("");
  const leaving = useRef<(() => void) | null>(null);
  useEffect(() => {
    const id = String(++nextFlowId) + "-" + Date.now();
    owner.current = id;
    history.replaceState({ ...history.state, wizardFlow: id, wizardStep: -1 }, "");
    function restore(event: PopStateEvent) {
      if (event.state?.wizardFlow !== id) return;
      setStep(event.state.wizardStep);
      if (event.state.wizardStep === -1 && leaving.current) {
        const next = leaving.current;
        leaving.current = null;
        // Let Next restore the popped route before replacing it with the destination.
        window.setTimeout(() => { if (owner.current === id) next(); }, 0);
      }
    }
    window.addEventListener("popstate", restore);
    return () => {
      owner.current = "";
      leaving.current = null;
      window.removeEventListener("popstate", restore);
    };
  }, []);
  function advance() {
    if (leaving.current) return;
    const next = step + 1;
    history.pushState({ ...history.state, wizardFlow: owner.current, wizardStep: next }, "");
    setStep(next);
  }
  function back() {
    if (!leaving.current && step >= 0) history.back();
  }
  function leave(next: () => void) {
    if (!owner.current || leaving.current) return;
    const entry = history.state;
    if (entry?.wizardFlow === owner.current && entry.wizardStep >= 0) {
      leaving.current = next;
      history.go(-entry.wizardStep - 1);
    } else next();
  }
  return { step, advance, back, leave };
}
