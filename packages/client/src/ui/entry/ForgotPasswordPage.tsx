import { useState } from "react";
import { normalizeAccountUsername, USERNAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { GoogleSignInButton } from "../auth/GoogleSignInButton";
import { useAuthConfig } from "../auth/useAuthConfig";
import { IconButton } from "../kit/IconButton";
import { Button, TextField } from "../kit";
import { useWords } from "../words/useWords";
import { EntryCard } from "./EntryPage";
import { requestRecovery, RESET_LINK_MINUTES } from "./newPassword";

export function ForgotPasswordPage({ endpoint, username: known, onBack }: { endpoint: string; username: string; onBack(username: string): void }) {
  const say = useWords(), [username, setUsername] = useState(known), config = useAuthConfig(endpoint);
  const [state, setState] = useState<"idle" | "busy" | "invalid" | "failed" | "sent">("idle");
  const busy = state === "busy";
  const submit = async () => {
    if (busy || state === "sent") return;
    const name = normalizeAccountUsername(username.trim());
    if (!name) return setState("invalid");
    setState("busy");
    try { await requestRecovery(endpoint, name); setState("sent"); }
    catch { setState("failed"); }
  };
  return <EntryCard className="e-recover" title={say("pass.forgotTitle")} onSubmit={() => void submit()}>
    <IconButton icon="back" word={say("who.toSignIn")} onPress={() => onBack(username.trim())} />
    {state === "sent" ? <>
      <p role="status">{say("pass.sent")}</p>
      <p>{say("pass.minutes", { minutes: RESET_LINK_MINUTES })}</p>
      <Button kind="main" word={say("who.toSignIn")} onPress={() => onBack(username.trim())} />
    </> : <>
      <p>{say("pass.askSomebody")}</p>
      <TextField label={say("who.signInName")} autoComplete="username" exact maxLength={USERNAME_MAX_CHARACTERS} value={username} onChange={value => { if (!busy) { setUsername(value); setState("idle"); } }} />
      {(state === "failed" || state === "invalid") && <p className="k-problem" role="alert">{say(state === "invalid" ? "who.usernameHint" : "pass.failed")}</p>}
      <Button submit wide kind="main" busy={busy} word={say("pass.submit")} />
      {config.google && <GoogleSignInButton endpoint={endpoint} />}
    </>}
    {config.helpContact && <p>{say("pass.ask", { contact: config.helpContact })}</p>}
  </EntryCard>;
}
