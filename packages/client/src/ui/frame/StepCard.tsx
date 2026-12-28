import "./mountedCard.css";
import { useRef, useState, type ReactNode } from "react";
import { IconButton } from "../kit/IconButton";
import { lostWords } from "./audience";
import { keepSame } from "./frameStore";
import { useWords } from "../words/useWords";
import { Button, Confirmation, Icon, type IconName } from "../kit";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import { useCardQueue, useCardStep, useSafePress } from "./frameSteps";
import { grant } from "./frameWishes";
import { meaningOf } from "./heldSentence";
import { speak, speakAll, type Said } from "./said";
import { cardChoices, cardWord } from "./cardChoices";

interface AskCardProps {
  icon: IconName; off?: boolean; title: string; texts?: readonly string[];
  alarm?: boolean; journey?: boolean; mounted?: boolean; label?: string;
  onEscape?: () => void; children: ReactNode;
}

function AskCard({ icon, off, title, texts = [], alarm, journey, mounted, label, onEscape, children }: AskCardProps) {
  const say = useWords(), { waiting } = useCardQueue();
  return <section className={`k-card f-ask${alarm ? " is-alarm" : ""}${journey ? " is-journey" : ""}${mounted ? " is-mounted" : ""}`} role={alarm ? "alert" : "status"} aria-label={label} data-covers-map data-keeps-panel
    onKeyDown={event => {
      // Only a press inside this card belongs to it. Typing and Esc in a panel still belong to the panel.
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) onEscape?.();
    }}>
    <span className="f-ask-picture"><Icon name={icon} off={off} /></span>
    <div className="f-ask-copy">
      <div className="f-ask-text" tabIndex={0} role="region" aria-label={title}>
        <h2>{title}</h2>{texts.filter(Boolean).map(text => <p key={text}>{text}</p>)}
      </div>
      {waiting > 0 && <strong className="f-waiting">{say("step.waiting", { count: waiting })}</strong>}
    </div>
    <div className="f-ask-acts">{children}</div>
  </section>;
}

/** Closing a connection alert cannot move the session or leave somebody without a way back. */
function ConnectionCard({ lost }: { lost: boolean }) {
  const say = useWords(), wishes = useWishes(), [closed, setClosed] = useState(false);
  const before = useRef<readonly Said[]>([]), detail = useFrame(state => (before.current = keepSame(before.current, lostWords(state))));
  const close = () => setClosed(true), icon = lost ? "line" : "screen";
  if (closed) return <div className="f-connection" data-covers-map>
    <Button icon={icon} off={lost} word={say(lost ? "line.lostShort" : "step.elsewhere")} onPress={() => setClosed(false)} />
  </div>;
  return <AskCard alarm icon={icon} off={lost} title={say(lost ? "line.lost" : "step.elsewhere")} onEscape={close}
    texts={lost ? detail.map(text => speak(say, text)) : [say("step.elsewhereHelp")]}>
    <Button icon="close" word={say("close")} onPress={close} />
    <Button kind="main" icon={lost ? "turn" : "tick"} word={say(lost ? "tryAgain" : "step.useHere")} onPress={() => lost ? wishes.tryLineAgain() : wishes.useHere()} />
  </AskCard>;
}

/** A card never takes the focus away from somebody typing. Replacing the
 * question replaces its buttons too, so a held key cannot accept the next one. */
export function StepCard() {
  const say = useWords(), wishes = useWishes(), { phone, low, tight } = useRoom();
  const step = useCardStep(), main = useMainPlace(), queue = useCardQueue();
  const panel = useFrame(state => state.open);
  const choices = step && cardChoices(step);
  // A replacement device may have the same actions but a different name.
  const meaning = meaningOf(step, [[step?.text], ...(choices?.acts.map(act => act.wish) ?? [])]);
  const safely = useSafePress(meaning);
  if (!step || !choices) return null;
  if (panel && (step.id.startsWith("freeDesk ") || step.main?.wish[0] === "sitDown")) return null;
  if (step.id === "lost" || step.id === "elsewhere") return <ConnectionCard key={step.id} lost={step.id === "lost"} />;
  const { acts, decline, dismiss } = choices;
  const close = () => safely(() => queue.dismiss(step.id));
  const escape = decline ? () => safely(() => grant(wishes, decline.wish)) : dismiss ? close : undefined;
  if (step.id.startsWith("freeDesk ") && step.main && decline && queue.waiting === 0) {
    const take = step.main;
    return <div className="f-desk-offer" role="group" aria-label={speak(say, step.text)} data-covers-map data-keeps-panel
      onKeyDown={event => {
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) escape?.();
      }}>
      <Button icon="desk" word={speak(say, take.word)} onPress={() => safely(() => grant(wishes, take.wish, step.id))} />
      <IconButton icon="close" word={say("notNow")} onPress={escape} />
    </div>;
  }
  const journey = phone && step.main?.wish[0] === "stopWalking";
  const mounted = journey && step.icon === "pin", title = speak(say, step.text);
  return <AskCard key={meaning} onEscape={escape} journey={journey} mounted={mounted} label={mounted && low && !tight ? title : undefined}
    icon={step.icon} off={step.off} alarm={step.look === "problem"} title={mounted && low && !tight ? say("step.mounted") : title}
    texts={[speakAll(say, journey && step.brief ? step.brief.sub : step.sub)]}>
    {dismiss && <Button icon="close" word={say("notNow")} onPress={close} />}
    {acts.map(act => <Button key={JSON.stringify(act.wish)} kind={act === step.main && (main === "card" || phone) ? "main" : "quiet"}
      icon={act.icon} word={speak(say, cardWord(act))} onPress={() => safely(() => grant(wishes, act.wish, step.id))} />)}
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
