import type { PatientState } from "./patientLoad";
import { WAIT_TEXT } from "./waitText";

/** Waiting for one part of a page while the rest works. */
export function EntryWaitLine({ label, state, onTryNow }: { label: string; state: PatientState; onTryNow(): void }) {
  if (state.phase !== "trouble") return <p className="empty-people" role="status">{label}{state.phase === "loading" && state.slow && ` ${WAIT_TEXT.slow}`}</p>;
  return <div className="lobby-collection-error"><p className="entry-problem" role="alert">{state.text} {WAIT_TEXT.again}</p><button className="lobby-button" type="button" onClick={onTryNow}>{state.trying ? WAIT_TEXT.trying : WAIT_TEXT.tryNow}</button></div>;
}
