import type { Ref } from "react";
import { DISPLAY_NAME_MAX_CHARACTERS, USERNAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { TextField } from "../kit";
import { useWords } from "../words/useWords";
import { usernameLooksWrong, withDisplayName, withUsername, type NameEntry } from "./nameEntry";

type Props = { entry: NameEntry; onChange(entry: NameEntry): void; displayRef?: Ref<HTMLInputElement>; usernameRef?: Ref<HTMLInputElement> };

/** The two names of a new account, each with its rule before anybody types. */
export function NameFields({ entry, onChange, displayRef, usernameRef }: Props) {
  const say = useWords();
  return <>
    <TextField label={say("who.yourName")} help={say("who.yourNameHelp")} inputRef={displayRef} autoComplete="name" maxLength={DISPLAY_NAME_MAX_CHARACTERS} value={entry.displayName} onChange={(name) => onChange(withDisplayName(entry, name))} />
    <TextField label={say("who.signInName")} help={say("who.signInNameHelp", { rule: say("who.signInNameRule") })} wrong={usernameLooksWrong(entry)} inputRef={usernameRef} autoComplete="username" exact maxLength={USERNAME_MAX_CHARACTERS} value={entry.username} onChange={(name) => onChange(withUsername(entry, name))} />
  </>;
}
