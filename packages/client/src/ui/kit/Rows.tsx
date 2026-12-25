import type { ReactNode, Ref } from "react";
import type { WordKey } from "../words/words";
import { useWords } from "../words/useWords";
import { foundParts } from "./found";
import { StateIcon } from "./Icon";
import type { PersonState } from "./icons";

interface ListRowProps {
  /** An icon, a face or a time. */
  picture?: ReactNode;
  name: ReactNode;
  sub?: ReactNode;
  after?: ReactNode;
  chosen?: boolean;
  /** What belongs to the chosen row and opens below it: more words and buttons. */
  children?: ReactNode;
  buttonRef?: Ref<HTMLButtonElement>;
  onPress(): void;
}

/** One line of a list. The whole line is the button. */
export function ListRow({ picture, name, sub, after, chosen = false, children, buttonRef, onPress }: ListRowProps) {
  const row = <button ref={buttonRef} type="button" className={`k-row${chosen && !children ? " is-chosen" : ""}`} aria-expanded={children ? chosen : undefined} aria-pressed={children ? undefined : chosen} onClick={onPress}>
    {picture}<span className="k-row-text"><span className="k-row-name">{name}</span>{sub && <span className="k-row-sub">{sub}</span>}</span>{after}
  </button>;
  return chosen && children ? <section className="k-opened-row">{row}<div className="k-row-more">{children}</div></section> : row;
}

export const PERSON_STATE_WORDS: Readonly<Record<PersonState, WordKey & `person.${PersonState}`>> = {
  free: "person.free", busy: "person.busy", meeting: "person.meeting", lunch: "person.lunch", coffee: "person.coffee", soon: "person.soon", away: "person.away", off: "person.off",
};

/** A face with the state of the person on its edge. Somebody who is not at work is grey. */
export function Face({ picture, state, size = "m" }: { picture: string | null; state?: PersonState; size?: "s" | "m" | "l" }) {
  return <span className={`k-face is-${size}${state === "off" ? " is-gone" : ""}`} aria-hidden="true">{picture ? <img src={picture} alt="" draggable={false} /> : <span className="k-face-empty" />}{state && <StateIcon state={state} />}</span>;
}

/** The state in a picture and in words. more: until when, or where. */
export function PersonStateLine({ state, more }: { state: PersonState; more?: string }) {
  const say = useWords();
  return <span className="k-state-line"><StateIcon state={state} /><span>{say(PERSON_STATE_WORDS[state])}{more && ` · ${more}`}</span></span>;
}

interface PersonRowProps { name: string; job?: string; picture: string | null; state: PersonState; search?: string; chosen?: boolean; after?: ReactNode; children?: ReactNode; onPress(): void }

/** A person in a list: face, name, job and state; where room is short the job is cut, never the state. The letters that were searched for are marked. */
export function PersonRow({ name, job, picture, state, search = "", chosen, after, children, onPress }: PersonRowProps) {
  const say = useWords(), marked = (text: string) => foundParts(text, search).map((part, at) => part.found ? <mark key={at}>{part.text}</mark> : part.text);
  return <ListRow picture={<Face picture={picture} state={state} />} name={marked(name)} sub={<span className="k-job-state">{job && <span className="k-cut">{marked(job)}</span>}{job && " · "}<span>{say(PERSON_STATE_WORDS[state])}</span></span>} chosen={chosen} after={after} onPress={onPress}>{children}</ListRow>;
}
