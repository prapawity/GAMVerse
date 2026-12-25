import { useState } from "react";
import { USERNAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { GoogleSignInButton } from "../auth/GoogleSignInButton";
import { useAuthConfig } from "../auth/useAuthConfig";
import { Button, TextField } from "../kit";
import { useWords } from "../words/useWords";
import { EntryCard } from "./EntryPage";
import { forgottenPasswordText, RESET_LINK_MINUTES, whoCanHelp } from "./newPassword";
import { useCopied } from "./useCopied";

/** No mail is sent. The page says who can make a link for a new password and gives a message that is ready to send. */
export function ForgotPasswordPage({ endpoint, username: known, onBack }: { endpoint: string; username: string; onBack(username: string): void }) {
  const say = useWords(), [username, setUsername] = useState(known), config = useAuthConfig(endpoint), text = forgottenPasswordText(username), { copied, copy } = useCopied(text);
  return <EntryCard title={say("pass.forgotTitle")}>
    {config.google && <><p>{say("pass.withGoogle")}</p><GoogleSignInButton endpoint={endpoint} /><div className="e-or" role="separator">{say("who.or")}</div></>}
    <p>{whoCanHelp(config.helpContact)} {say("pass.how")} {say("pass.minutes", { minutes: RESET_LINK_MINUTES })}</p>
    <TextField label={say("pass.nameIfKnown")} autoComplete="username" exact maxLength={USERNAME_MAX_CHARACTERS} value={username} onChange={setUsername} />
    <div><strong>{say("pass.sendThis")}</strong><p className="e-copy">{text}</p></div>
    {copied !== null && <p role="status">{say(copied ? "pass.copied" : "pass.notCopied")}</p>}
    <div className="e-buttons"><Button wide kind="main" icon="copy" word={say("pass.copy")} onPress={() => copy(text)} /><Button wide icon="back" word={say("who.toSignIn")} onPress={() => onBack(username.trim())} /></div>
  </EntryCard>;
}
