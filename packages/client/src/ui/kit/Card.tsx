import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useWords } from "../words/useWords";
import { Button } from "./Button";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { useOpened } from "./usePanel";

/** A sentence that waits long enough to be read, and longer while the pointer or the focus is on it. */
export const CONFIRMATION_MS = 8_000;

/** Something small on the map: a sheet with a solid ground. */
export const Card = ({ title, children }: { title?: string; children: ReactNode }) => <section className="k-card">{title && <h2>{title}</h2>}{children}</section>;

interface QuestionProps {
  icon?: IconName;
  question: string;
  /** What happens then. */
  text?: string;
  /** The answer that changes nothing. It has the focus, and Esc gives it. */
  stay: string;
  go: string;
  goIcon?: IconName;
  /** Leaves or deletes. Otherwise the answer is the next step. */
  danger?: boolean;
  busy?: boolean;
  onStay(): void;
  onGo(): void;
}

/**
 * A small question before something that cannot be taken back. It stands on the map and does not lock the rest: mic, camera and
 * share can be pressed while it waits.
 */
export function Question({ icon, question, text, stay, go, goIcon, danger, busy, onStay, onGo }: QuestionProps) {
  const card = useRef<HTMLElement>(null), stayButton = useRef<HTMLButtonElement>(null), questionId = useId(), textId = useId();
  useOpened(card, () => { if (!busy) onStay(); });
  useEffect(() => { stayButton.current?.focus({ preventScroll: true }); }, []);
  return <section ref={card} className="k-card k-question" role="alertdialog" aria-labelledby={questionId} aria-describedby={text ? textId : undefined}>
    {icon && <span className="k-question-picture"><Icon name={icon} size="m" /></span>}
    <div><h2 id={questionId}>{question}</h2>{text && <p id={textId}>{text}</p>}</div>
    <div className="k-answers"><Button buttonRef={stayButton} word={stay} stopped={busy} onPress={onStay} /><Button kind={danger ? "danger" : "main"} icon={goIcon} word={go} busy={busy} onPress={onGo} /></div>
  </section>;
}

/** Says that something is done, and takes it back with one press. It goes away by itself. problem: it did not work. */
export function Confirmation({ text, problem, onUndo, onDone }: { text: string; problem?: boolean; onUndo?(): void; onDone(): void }) {
  const say = useWords(), [held, setHeld] = useState(false), done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    if (held) return;
    const wait = setTimeout(() => done.current(), CONFIRMATION_MS);
    return () => clearTimeout(wait);
  }, [held, text]);
  return <div className="k-card k-confirmation" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
    <Icon name={problem ? "warn" : "tick"} /><span role="status">{text}</span>{onUndo && <Button icon="undo" word={say("undo")} onPress={onUndo} />}
  </div>;
}
