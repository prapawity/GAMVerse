import { useId, useRef, type HTMLInputAutoCompleteAttribute } from "react";
import { useWords } from "../words/useWords";
import { Button } from "./Button";
import { Icon } from "./Icon";

interface TextFieldProps {
  label: string;
  value: string;
  hint?: string;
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
  onChange(value: string): void;
}

export function TextField({ label, value, hint, problem, type = "text", rows, first, onChange, ...rest }: TextFieldProps) {
  const id = useId(), helpId = useId();
  const shared = { id, value, placeholder: hint, "aria-invalid": problem ? true : undefined, "aria-describedby": problem ? helpId : undefined, "data-first-focus": first || undefined, ...rest };
  return <div className="k-text-field">
    <label htmlFor={id}>{label}</label>
    <div className={`k-field${problem ? " is-wrong" : ""}`}>{rows ? <textarea {...shared} rows={rows} onChange={(event) => onChange(event.target.value)} /> : <input {...shared} type={type} onChange={(event) => onChange(event.target.value)} />}</div>
    {problem && <p id={helpId} className="k-problem" role="alert"><Icon name="warn" />{problem}</p>}
  </div>;
}

interface SearchFieldProps { label: string; hint?: string; value: string; first?: boolean; onChange(value: string): void }

/** Clearing puts the cursor back into the field. */
export function SearchField({ label, hint = label, value, first, onChange }: SearchFieldProps) {
  const say = useWords(), input = useRef<HTMLInputElement>(null);
  return <div className="k-field is-search" role="search"><Icon name="search" />
    <input ref={input} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} value={value} placeholder={hint} aria-label={label} data-first-focus={first || undefined} onChange={(event) => onChange(event.target.value)} />
    {value && <Button kind="plain" icon="close" word={say("clear")} onPress={() => { onChange(""); input.current?.focus(); }} />}
  </div>;
}
