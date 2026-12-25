import { useId, useState, type Ref } from "react";
import { PASSWORD_MAX_CHARACTERS } from "@gammyverse/shared";

const WORDS = { show: "Show password", hide: "Hide password" };
type Props = { label: string; value: string; onChange(value: string): void; autoComplete: "current-password" | "new-password"; hint?: string; inputRef?: Ref<HTMLInputElement>; tutorialTarget?: string };

/** Every place where somebody types a password looks and works the same. */
export function PasswordField({ label, value, onChange, autoComplete, hint, inputRef, tutorialTarget }: Props) {
  const [visible, setVisible] = useState(false), id = useId();
  return <div className="entry-field"><label htmlFor={id}>{label}</label>
    <div className="auth-password-field"><input id={id} ref={inputRef} data-tutorial-target={tutorialTarget} type={visible ? "text" : "password"} autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} maxLength={PASSWORD_MAX_CHARACTERS}
      aria-describedby={hint ? `${id}-hint` : undefined} value={value} onChange={(event) => onChange(event.target.value)} />
      <button className="password-visibility-toggle" type="button" aria-label={visible ? WORDS.hide : WORDS.show} title={visible ? WORDS.hide : WORDS.show} aria-pressed={visible} onClick={() => setVisible((shown) => !shown)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{visible ? <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></> : <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.8 4.4 10 7-.4.9-1.2 2-2.3 3M6.2 6.3C3.9 7.7 2.5 10 2 12c1.2 0 2-.2 2.9-.5" />}</svg>
      </button></div>
    {hint && <small id={`${id}-hint`} className="entry-hint">{hint}</small>}
  </div>;
}
