import { useId, type Ref } from "react";
import { DISPLAY_NAME_MAX_CHARACTERS, USERNAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { ACCOUNT_WORDS } from "./account";
import { usernameLooksWrong, withDisplayName, withUsername, type NameEntry } from "./nameEntry";

const WORDS = {
  display: "Your name", displayHint: "Your colleagues see this name. Any language.",
  signIn: "Sign-in name", signInHint: `Only for signing in. ${ACCOUNT_WORDS.signInNameRule}`,
};
type Props = { entry: NameEntry; onChange(entry: NameEntry): void; displayRef?: Ref<HTMLInputElement>; usernameRef?: Ref<HTMLInputElement> };

/** The two names of a new account, each with its rule before anybody types. */
export function NameFields({ entry, onChange, displayRef, usernameRef }: Props) {
  const id = useId(), wrong = usernameLooksWrong(entry);
  return <>
    <div className="entry-field"><label htmlFor={`${id}-display`}>{WORDS.display}</label>
      <input id={`${id}-display`} ref={displayRef} autoComplete="name" maxLength={DISPLAY_NAME_MAX_CHARACTERS} aria-describedby={`${id}-display-hint`} value={entry.displayName} onChange={(event) => onChange(withDisplayName(entry, event.target.value))} />
      <small id={`${id}-display-hint`} className="entry-hint">{WORDS.displayHint}</small></div>
    <div className="entry-field"><label htmlFor={`${id}-sign-in`}>{WORDS.signIn}</label>
      <input id={`${id}-sign-in`} ref={usernameRef} data-tutorial-target="auth-username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={USERNAME_MAX_CHARACTERS} aria-invalid={wrong} aria-describedby={`${id}-sign-in-hint`} value={entry.username} onChange={(event) => onChange(withUsername(entry, event.target.value))} />
      <small id={`${id}-sign-in-hint`} className={`entry-hint${wrong ? " is-wrong" : ""}`}>{WORDS.signInHint}</small></div>
  </>;
}
