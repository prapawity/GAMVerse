import { useId, type ReactNode, type Ref } from "react";
import { barLook, type BarState } from "./barLook";
import { Badge } from "./Badge";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { Slot } from "./Slot";
import { useBarFit } from "./useBarFit";

/** The dark frame at the bottom. Mic, camera and share keep their places in it and nothing covers them. */
export function Bar({ name, children }: { name: string; children: ReactNode }) {
  return <footer ref={useBarFit()} className="k-bar" role="group" aria-label={name}>{children}</footer>;
}

interface BarButtonProps {
  compact?: boolean;
  expanded?: boolean;
  pressed?: boolean;
  icon: IconName;
  word: string;
  /** Full action name when a compact label is shown. */
  label?: string;
  /** All words that can stand here, so that the neighbours never move. */
  words?: readonly string[];
  /** Only for mic, camera and share. */
  state?: BarState;
  /** The icon is never crossed out: sharing that is off is no problem and nothing that was switched off. */
  plain?: boolean;
  /** main: the next step. danger: leave. */
  kind?: "quiet" | "main" | "danger";
  /** Picture and word side by side: the one main button at the right end. */
  side?: boolean;
  /** What is wrong, for screen readers; the eye reads it in the sentence of the bar. */
  why?: string;
  count?: number;
  countName?: string;
  buttonRef?: Ref<HTMLButtonElement>;
  onPress(): void;
}

export function BarButton({ compact, expanded, pressed, icon, word, label, words, state, plain, kind = "quiet", side, why, count, countName, buttonRef, onPress }: BarButtonProps) {
  const whyId = useId(), looks = state ? barLook(state) : null;
  const hint = label ?? word;
  const name = compact ? [hint, count && countName].filter(Boolean).join(" · ") : label ?? (state ? word : undefined);
  return <button ref={buttonRef} data-tool={icon} data-compact={compact || undefined} aria-expanded={expanded} aria-pressed={pressed} type="button" className={`k-bar-btn is-${looks?.look === "quiet" || !looks ? kind : looks.look}${side ? " is-side" : ""}`} data-state={state} aria-label={name} aria-describedby={why ? whyId : undefined} onClick={onPress}>
    <span className="k-bar-picture"><Icon name={icon} size="m" off={!plain && looks?.crossed} />{looks?.mark && <span className="k-mark"><Icon name={looks.mark} off={looks.mark === "line"} /></span>}</span>
    {compact ? <span className="k-tool-hint" aria-hidden="true">{hint}</span> : state && icon === "mic" ? <span className="k-slot">
      <Slot word={word} words={words} />
      <span className="k-bar-weight" aria-hidden="true"><Slot word={word} words={words} /></span>
    </span> : <Slot word={word} words={words} />}
    {why && <span id={whyId} className="k-heard-only">{why}</span>}
    <Badge count={count ?? 0} name={countName ?? ""} />
  </button>;
}

/** One of the two plain sentences beside mic, camera and share: who hears me, who sees me. The words come from the real line. */
export function BarLine({ icon, words, all, look }: { icon: "ear" | "eye"; words: string; /** Every sentence that can stand here, with the greatest number, so that the buttons beside it never move. */ all?: readonly string[]; look: "yes" | "no" | "problem" }) {
  return <span className={`k-bar-line is-${look}`}><Icon name={icon} off={look !== "yes"} /><Slot word={words} words={all} /></span>;
}
export const BarLines = ({ children }: { children: ReactNode }) => <div className="k-bar-lines" role="status">{children}</div>;
