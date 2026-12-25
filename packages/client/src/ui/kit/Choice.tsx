import { useId, useRef, type KeyboardEvent } from "react";
import { nextInRow, tabStop } from "./focusOrder";
import { Icon } from "./Icon";
import type { IconName } from "./icons";

export interface Answer<T> { readonly value: T; readonly word: string; readonly icon?: IconName; readonly sub?: string; readonly why?: string }
interface ChoiceProps<T> {
  /** What is chosen here, for example "Size of the letters". */
  name: string;
  nameShown?: boolean;
  answers: readonly Answer<T>[];
  value: T;
  /** short: little room, so the chosen answer carries no tick. tabs: the parts of a panel. */
  look?: "answers" | "short" | "tabs";
  onChoose(value: T): void;
}

/** One of a few answers, all of them visible. The chosen one is dark and carries a tick, and its width does not change. */
export function Choice<T extends string | number>({ name, nameShown, answers, value, look = "answers", onChoose }: ChoiceProps<T>) {
  const nameId = useId(), row = useRef<HTMLDivElement>(null);
  const usable = answers.map((answer) => !answer.why), chosen = answers.findIndex((answer) => answer.value === value), stop = tabStop(chosen, usable), tabs = look === "tabs", ticks = look === "answers";
  const onKeyDown = (event: KeyboardEvent, at: number) => {
    const next = event.ctrlKey || event.metaKey || event.altKey ? null : nextInRow(event.key, at, usable);
    if (next === null) return;
    // The map must not walk by the same key.
    event.preventDefault();
    event.stopPropagation();
    row.current?.querySelectorAll<HTMLElement>(".k-answer")[next]?.focus();
    onChoose(answers[next].value);
  };
  return <div className={`k-choice is-${look}`}>
    <span id={nameId} className={nameShown ? "k-choice-name" : "k-heard-only"}>{name}</span>
    <div ref={row} className="k-choice-row" role={tabs ? "tablist" : "radiogroup"} aria-labelledby={nameId}>
      {answers.map((answer, at) => {
        const on = at === chosen;
        return <button key={answer.value} type="button" className={`k-btn is-quiet k-answer${on ? " is-chosen" : ""}`} role={tabs ? "tab" : "radio"} {...(tabs ? { "aria-selected": on } : { "aria-checked": on })}
          tabIndex={at === stop ? 0 : -1} aria-disabled={answer.why ? true : undefined} onKeyDown={(event) => onKeyDown(event, at)} onClick={answer.why ? undefined : () => onChoose(answer.value)}>
          {on && ticks ? <Icon name="tick" /> : answer.icon ? <Icon name={answer.icon} /> : ticks && <span className="k-tick-room" />}
          <span className="k-words">{answer.word}{(answer.sub ?? answer.why) && <small>{answer.sub ?? answer.why}</small>}</span>
          {ticks && !on && !answer.icon && <span className="k-tick-room" />}
        </button>;
      })}
    </div>
  </div>;
}
