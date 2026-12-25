import { useEffect, useRef, type ReactNode } from "react";
import { BrandMark } from "../BrandMark";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import type { PatientState } from "./patientLoad";
import { WAIT_TEXT } from "./waitText";

/** A whole page of waiting. Every key keeps its usual meaning, so reloading and the browser's own keys work. */
export function WaitPage({ text, waiting = true, buttons }: { text: string; waiting?: boolean; buttons?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), withButtons = Boolean(buttons);
  useEffect(() => { (ref.current?.querySelector("button") ?? ref.current)?.focus(); }, [withButtons]);
  return <div ref={ref} className="e-wait" tabIndex={-1}>
    <BrandMark />
    <p role="status" aria-live="polite">{text}</p>
    {waiting && <span className="k-loading" aria-hidden="true"><i /><i /><i /></span>}
    {buttons && <div className="e-wait-buttons">{buttons}</div>}
  </div>;
}

/** Waiting for something that the page cannot do without. */
export function EntryWait({ label, state, onTryNow, children }: { label: string; state: PatientState; onTryNow(): void; children?: ReactNode }) {
  const say = useWords();
  if (state.phase !== "trouble") return <WaitPage text={state.phase === "loading" && state.slow ? `${label} ${WAIT_TEXT.slow}` : label} />;
  return <WaitPage text={`${state.text} ${WAIT_TEXT.again}`} buttons={<><Button kind="main" icon="turn" word={say(state.trying ? "wait.trying" : "tryAgain")} words={[say("wait.trying"), say("tryAgain")]} onPress={onTryNow} />{children}</>} />;
}
