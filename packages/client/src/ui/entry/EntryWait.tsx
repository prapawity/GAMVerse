import { useEffect, useRef, type ReactNode } from "react";
import { BrandMark } from "../BrandMark";
import type { PatientState } from "./patientLoad";
import { WAIT_TEXT } from "./waitText";



/** A whole page of waiting. Every key keeps its usual meaning, so reloading and the browser's own keys work. */
export function WaitPage({ text, waiting = true, buttons }: { text: string; waiting?: boolean; buttons?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), withButtons = Boolean(buttons);
  useEffect(() => { (ref.current?.querySelector("button") ?? ref.current)?.focus(); }, [withButtons]);
  return <div ref={ref} className={`full-screen-loading entry-wait${waiting ? "" : " is-stopped"}`} tabIndex={-1}>
    <div className="full-screen-loading-mark" aria-hidden="true"><span className="full-screen-loading-ring" /><BrandMark className="full-screen-loading-logo" /></div>
    <span className="full-screen-loading-label" role="status" aria-live="polite">{text}</span>
    {buttons && <div className="entry-buttons">{buttons}</div>}
  </div>;
}

/** Waiting for something that the page cannot do without. */
export function EntryWait({ label, state, onTryNow, children }: { label: string; state: PatientState; onTryNow(): void; children?: ReactNode }) {
  if (state.phase !== "trouble") return <WaitPage text={state.phase === "loading" && state.slow ? `${label} ${WAIT_TEXT.slow}` : label} />;
  return <WaitPage text={`${state.text} ${WAIT_TEXT.again}`} buttons={<><button type="button" className="is-main" onClick={onTryNow}>{state.trying ? WAIT_TEXT.trying : WAIT_TEXT.tryNow}</button>{children}</>} />;
}
