import "./rollingCard.css";
import { useRef, type ReactNode } from "react";
import { lostWords } from "./audience";
import { keepSame } from "./frameStore";
import { useWords } from "../words/useWords";
import { Button, Confirmation, Icon, type IconName } from "../kit";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import { useCardStep, useSafePress } from "./frameSteps";
import { grant } from "./frameWishes";
import { meaningOf } from "./heldSentence";
import { speak, speakAll, type Said } from "./said";
import type { Act } from "./nextStep";

interface AskCardProps { icon: IconName; off?: boolean; title: string; /** Each stands on a line of its own. */ texts?: readonly string[]; alarm?: boolean; journey?: boolean; rolling?: boolean; label?: string; children: ReactNode }

function AskCard({ icon, off, title, texts = [], alarm, journey, rolling, label, children }: AskCardProps) {
  return <section className={`k-card f-ask${alarm ? " is-alarm" : ""}${journey ? " is-journey" : ""}${rolling ? " is-rolling" : ""}`} role={alarm ? "alert" : "status"} aria-label={label} data-covers-map>
    <span className="f-ask-picture"><Icon name={icon} off={off} size="m" /></span>
    <div><h2>{title}</h2>{texts.filter(Boolean).map((text) => <p key={text}>{text}</p>)}</div>
    <div className="f-ask-acts">{children}</div>
  </section>;
}

/** What needs an answer stands on the map, always at the same place. It never takes the focus away from what somebody is typing. */
export function StepCard() {
  const say = useWords();
  const wishes = useWishes();
  const { phone, low, tight } = useRoom();
  const step = useCardStep();
  const main = useMainPlace();
  const line = useFrame((state) => state.line.state);
  const before = useRef<readonly Said[]>([]), lost = useFrame((state) => (before.current = keepSame(before.current, lostWords(state))));
  const others = [...step?.others ?? []].reverse();
  const safely = useSafePress(meaningOf(step, [...others, step?.main].map((act) => act?.wish)));
  if (line === "lost") return <AskCard alarm icon="line" off title={say("line.lost")} texts={lost.map((text) => speak(say, text))}><Button kind="main" icon="turn" word={say("tryAgain")} onPress={() => wishes.tryLineAgain()} /></AskCard>;
  if (line === "elsewhere") return <AskCard alarm icon="screen" title={say("step.elsewhere")} texts={[say("step.elsewhereHelp")]}><Button kind="main" icon="tick" word={say("step.useHere")} onPress={() => wishes.useHere()} /></AskCard>;
  if (!step) return null;
  const button = (act: Act, kind: "main" | "quiet") => <Button key={act.wish.join(" ")} kind={kind} icon={act.icon} word={speak(say, act.word)} onPress={() => safely(() => grant(wishes, act.wish))} />;
  // The phone has no permanent arrow keys. Use the existing short journey text above Stop.
  const journey = phone && step.main?.wish[0] === "stopWalking";
  const rolling = journey && step.icon === "chair";
  const title = speak(say, step.text);
  return <AskCard journey={journey} rolling={rolling} label={rolling && low && !tight ? title : undefined} icon={step.icon} off={step.off} alarm={step.look === "problem"} title={rolling && low && !tight ? say("step.rolling") : title} texts={[speakAll(say, journey && step.brief ? step.brief.sub : step.sub)]}>
    {others.map((act) => button(act, "quiet"))}
    {step.main && button(step.main, main === "card" || phone ? "main" : "quiet")}
  </AskCard>;
}

/** Says for a while that something has worked, above whatever asks for an answer. */
export function DoneLine() {
  const say = useWords();
  const wishes = useWishes();
  const done = useFrame((state) => state.done);
  if (!done) return null;
  const { id, text, undo, problem } = done;
  const away = () => wishes.putAway(`done ${id}`);
  return <Confirmation key={id} text={speak(say, text)} problem={problem} onUndo={undo && (() => { grant(wishes, undo); away(); })} onDone={away} />;
}
