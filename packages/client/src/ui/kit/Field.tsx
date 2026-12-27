import { useId, useRef, type HTMLInputAutoCompleteAttribute, type ReactNode, type Ref } from "react";
import { useWords } from "../words/useWords";
import { IconButton } from "./IconButton";
import { Icon } from "./Icon";

interface TextFieldProps {
  label: string;
  value: string;
  hint?: string;
  /** What belongs here, before anybody types. It stands below the field and stays. */
  help?: string;
  /** The words break the rule of `help`: the help stands out, and nothing new appears. */
  wrong?: boolean;
  /** What is wrong with the words and what helps. */
  problem?: string | null;
  type?: "text" | "password" | "email" | "url";
  name?: string;
  autoComplete?: HTMLInputAutoCompleteAttribute;
  maxLength?: number;
  required?: boolean;
  /** More than one line, for messages and notes. */
  rows?: number;
  first?: boolean;
  inputMode?: "text" | "numeric";
  /** Names for signing in and passwords: the phone writes no capital and corrects nothing. */
  exact?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  /** A button inside of the field, at its end. */
  after?: ReactNode;
  onChange(value: string): void;
}

export function TextField({ label, value, hint, help, wrong = false, problem, type = "text", rows, first, exact, inputRef, after, onChange, ...rest }: TextFieldProps) {
  const id = useId(), helpId = useId();
  const shared = { id, value, placeholder: hint, "aria-invalid": problem || wrong ? true : undefined, "aria-describedby": problem || help ? helpId : undefined, ...(exact ? { autoCapitalize: "none", spellCheck: false } : {}), "data-first-focus": first || undefined, ...rest };
  return <div className="k-text-field">
    <label htmlFor={id}>{label}</label>
    <div className={`k-field${problem || wrong ? " is-wrong" : ""}${after ? " has-after" : ""}`}>{rows ? <textarea {...shared} rows={rows} onChange={(event) => onChange(event.target.value)} /> : <input {...shared} ref={inputRef} type={type} onChange={(event) => onChange(event.target.value)} />}{after}</div>
    {help && !problem && <p id={helpId} className={wrong ? "k-problem" : "k-help"}>{wrong && <Icon name="warn" />}{help}</p>}
    {problem && <p id={helpId} className="k-problem" role="alert"><Icon name="warn" />{problem}</p>}
  </div>;
}

interface SearchFieldProps { label: string; hint?: string; value: string; first?: boolean; onChange(value: string): void }

/** Clearing puts the cursor back into the field. */
export function SearchField({ label, hint = label, value, first, onChange }: SearchFieldProps) {
  const say = useWords(), input = useRef<HTMLInputElement>(null);
  return <div className="k-field is-search" role="search"><Icon name="search" />
    <input ref={input} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} value={value} placeholder={hint} aria-label={label} data-first-focus={first || undefined} onChange={(event) => onChange(event.target.value)} />
    {value && <IconButton busy={false} icon="close" word={say("clear")} onPress={() => { onChange(""); input.current?.focus(); }} />}
  </div>;
}
