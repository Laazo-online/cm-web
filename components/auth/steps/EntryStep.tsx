import type { StepProps } from "../AuthFlow";

export function EntryStep({ state, update }: StepProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2 rounded-full bg-(--fern-800) p-1">
        <button
          type="button"
          onClick={() => update({ mode: "signup" })}
          className={`h-10 flex-1 rounded-full text-[14px] font-medium transition-colors ${
            state.mode === "signup" ? "bg-(--sand-500) text-(--fern-800)" : "text-(--paper-dim)"
          }`}
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Sign up
        </button>
        <button
          type="button"
          onClick={() => update({ mode: "login" })}
          className={`h-10 flex-1 rounded-full text-[14px] font-medium transition-colors ${
            state.mode === "login" ? "bg-(--sand-500) text-(--fern-800)" : "text-(--paper-dim)"
          }`}
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Log in
        </button>
      </div>
      <p className="text-[15px] text-(--paper-dim)" style={{ fontFamily: "var(--font-lz-sans)" }}>
        {state.mode === "signup" ? "Signup form coming in a later step." : "Login form coming in a later step."}
      </p>
    </div>
  );
}
