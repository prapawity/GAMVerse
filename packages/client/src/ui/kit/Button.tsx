import { useId, type ReactNode, type Ref } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { Slot } from "./Slot";

interface ButtonProps {
  icon?: IconName;
  /** The icon crossed out. */
  off?: boolean;
  word: string;
  /** All words that can stand on this button, when its word changes. */
  words?: readonly string[];
  /** main: the one next step of the screen. danger: leaves or deletes. plain: without an edge, inside a field. */
  kind?: "main" | "quiet" | "danger" | "plain";
  /** Over the whole width; "start" puts the words at its beginning. */
  wide?: boolean | "start";
  /** A second, quieter line. */
  sub?: string;
  /** Why it cannot be used now. The button stays reachable and says it. */
  why?: string;
  /** The press is on its way. A second press does nothing. */
  busy?: boolean;
  /** Cannot be used now, and everybody sees why: the first page has no page before it. */
  stopped?: boolean;
  submit?: boolean;
  after?: ReactNode;
  name?: string;
  /** The whole sentence for screen readers, where the word alone stands beside its thing. It begins with the word. */
  label?: string;
  opens?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  onPress?(): void;
}

/** A button on a light ground. A picture and a word, never a picture alone. */
export function Button({ icon, off, word, words, kind = "quiet", wide, sub, why, busy, stopped, submit, after, name, label, opens, buttonRef, onPress }: ButtonProps) {
  const whyId = useId(), idle = Boolean(why) || busy || stopped;
  return <button ref={buttonRef} type={submit && !idle ? "submit" : "button"} className={`k-btn is-${kind}${wide ? " is-wide" : ""}${wide === "start" ? " is-start" : ""}`} name={name} aria-label={label}
    aria-disabled={idle || undefined} aria-busy={busy || undefined} aria-describedby={why ? whyId : undefined} aria-expanded={opens} onClick={idle ? undefined : onPress}>
    {icon && <Icon name={icon} off={off} />}
    <span className="k-words"><Slot word={word} words={words} />{sub && <small>{sub}</small>}{why && <small id={whyId}>{why}</small>}</span>
    {after}
  </button>;
}
