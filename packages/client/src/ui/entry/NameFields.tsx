import type { Ref } from "react";
import { DISPLAY_NAME_MAX_CHARACTERS, USERNAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { TextField } from "../kit";
import { useWords } from "../words/useWords";
import { usernameLooksWrong, withDisplayName, withUsername, type NameEntry } from "./nameEntry";

type Props = { compact?: boolean; entry: NameEntry; onChange(entry: NameEntry): void; displayRef?: Ref<HTMLInputElement>; usernameRef?: Ref<HTMLInputElement> };

/** The two names of a new account, each with its rule before anybody types. */
export function NameFields({ compact = false, entry, onChange, displayRef, usernameRef }: Props) {
  const say = useWords();
  const wrong = usernameLooksWrong(entry);
  return <>
    <TextField label={say("who.displayName")} help={compact ? undefined : say("who.yourNameHelp")} inputRef={displayRef} autoComplete="name" maxLength={DISPLAY_NAME_MAX_CHARACTERS} value={entry.displayName} onChange={(name) => onChange(withDisplayName(entry, name))} />
    <TextField label={say("who.signInName")} help={say(compact && !wrong ? "who.usernameHint" : "who.signInNameRule")} wrong={wrong} inputRef={usernameRef} autoComplete="username" exact maxLength={USERNAME_MAX_CHARACTERS} value={entry.username} onChange={(name) => onChange(withUsername(entry, name))} />
  </>;
}
