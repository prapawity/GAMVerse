import { IconButton } from "../kit/IconButton";
import { useEffect, useRef, useState } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { sayer, type Say } from "../words/words";
import type { CheckStep, ConnectionCheckOutcome } from "./connectionCheck";
import { resultForIt, type ConnectionSentence } from "./connectionSentence";
import { browserFamily } from "./browserFamily";
import { CheckRefused, testConnection, type CheckPlace, type CheckRefusal } from "./officeConnectionCheck";

const STEP_WORDS = { office: "check.stepOffice", voice: "check.stepVoice", sound: "check.stepSound", strict: "check.stepStrict" } as const satisfies Record<CheckStep, string>;
/** Colour is never the only sign. */
const SIGNS = { good: "✓", weak: "!", bad: "✕" } as const satisfies Record<ConnectionSentence["verdict"], string>;
type Shown = { at: "start" | "asking" } | { at: "running"; step: CheckStep } | { at: "refused"; refusal: CheckRefusal } | { at: "done"; outcome: ConnectionCheckOutcome; sentence: ConnectionSentence; made: Date };

const refusalText = (say: Say, refusal: CheckRefusal): string => refusal.kind === "wait" ? say("check.wait", { seconds: refusal.seconds }) : say(refusal.kind === "notAllowed" ? "check.notAllowed" : "check.failed");

export interface ConnectionTestProps { place: CheckPlace; inTalk: boolean }

/** Finds out before a meeting whether voice will work here, and what to tell the IT department. */
export function ConnectionTest({ place, inTalk }: ConnectionTestProps) {
  const say = useWords(), [shown, setShown] = useState<Shown>({ at: "start" }), [copied, setCopied] = useState<"yes" | "no" | null>(null), running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const run = async () => {
    running.current?.abort();
    const abort = running.current = new AbortController();
    setCopied(null);
    setShown({ at: "running", step: "office" });
    try {
      const answer = await testConnection(place, step => { if (!abort.signal.aborted) setShown({ at: "running", step }); }, abort.signal);
      if (!abort.signal.aborted) setShown({ at: "done", ...answer, made: new Date() });
    } catch (cause) {
      if (abort.signal.aborted) return;
      if (!(cause instanceof CheckRefused)) console.warn("The connection test failed.", cause);
      setShown({ at: "refused", refusal: cause instanceof CheckRefused ? cause.refusal : { kind: "failed" } });
    }
  };
  const stop = () => { running.current?.abort(); setShown({ at: "start" }); };
  const forIt = shown.at !== "done" ? "" : resultForIt(shown.outcome, { at: shown.made, browser: browserFamily(navigator.userAgent), voiceHost: shown.outcome.voiceHost ?? "the voice server", relayHost: shown.outcome.relayHost }, sayer("en")(shown.sentence.text as "check.good"));
  const copy = async () => {
    try { await navigator.clipboard.writeText(forIt); setCopied("yes"); }
    catch { setCopied("no"); }
  };
  const button = (word: string, press: () => void) => <Button word={word} onPress={press} />;

  return <section className="connection-check" aria-label={say("check.start")}>
    {shown.at === "start" && <p>{say("check.about")}</p>}
    {shown.at === "asking" && <p role="alert">{say("check.inTalk")}</p>}
    {shown.at !== "start" && <strong>{say("check.start")}</strong>}
    <div role="status">
      {shown.at === "running" && <p>{say(STEP_WORDS[shown.step])}</p>}
      {shown.at === "refused" && <p>{refusalText(say, shown.refusal)}</p>}
      {shown.at === "done" && <div className="connection-check-result">
        <span aria-hidden="true" className={`connection-check-sign is-${shown.sentence.verdict}`}>{SIGNS[shown.sentence.verdict]}</span>
        <strong>{say(shown.sentence.text as "check.good")}</strong>
        {shown.sentence.advice && <p>{say(shown.sentence.advice as "check.good")}</p>}
      </div>}
    </div>
    <div className="connection-check-actions">
      {(shown.at === "start" || shown.at === "refused" || shown.at === "done") && (shown.at === "start" ? button(say("check.start"), () => inTalk ? setShown({ at: "asking" }) : void run()) : <IconButton icon="turn" word={say("check.again")} onPress={() => inTalk ? setShown({ at: "asking" }) : void run()} />)}
      {shown.at === "asking" && <>{button(say("check.anyway"), () => void run())}{button(say("notNow"), stop)}</>}
      {shown.at === "running" && button(say("check.stop"), stop)}

    </div>
    {shown.at === "done" && <details><summary>{say("check.details")}</summary><pre>{forIt}</pre><Button word={say(copied === "yes" ? "check.copied" : "check.copy")} onPress={() => void copy()} /></details>}
    {copied === "no" && <><p role="alert">{say("check.copyFailed")}</p><textarea readOnly value={forIt} aria-label={say("check.copy")} onFocus={event => event.currentTarget.select()} /></>}
  </section>;
}
