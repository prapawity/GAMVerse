import { useEffect, useRef, useState } from "react";
import { USERNAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { ACCOUNT_WORDS, submissionProblem, type AuthSubmission } from "../entry/account";
import { EntryCard, EntryProblem } from "../entry/EntryPage";
import { NameFields } from "../entry/NameFields";
import { NO_NAMES, withUsername } from "../entry/nameEntry";
import { PasswordField } from "../entry/PasswordField";
import { Button, TextField } from "../kit";
import { useWords } from "../words/useWords";
import type { AuthMode } from "./authMode";
import { readGoogleErrorFromSearch } from "./googleAuthErrors";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { useAuthConfig } from "./useAuthConfig";

export type { AuthMode, AuthSubmission };

type AuthCardProps = {
  endpoint: string;
  mode: AuthMode;
  onModeChange(mode: AuthMode): void;
  /** Who invites to which office, when the person came with an invitation. */
  invitation: string | null;
  /** Filled in after a new password was set. */
  username: string;
  busy: boolean;
  onForgot(username: string): void;
  /** Resolves to null when the person is in, otherwise to what went wrong. */
  onSubmit(submission: AuthSubmission): Promise<{ problem: string; suggestion?: string } | null>;
};

/** One sign-in for everybody, also for the people who look after GAMVerse. */
export function AuthCard({ endpoint, mode, onModeChange, invitation, username, busy, onForgot, onSubmit }: AuthCardProps) {
  const say = useWords();
  const [names, setNames] = useState(() => withUsername(NO_NAMES, username));
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<{ problem: string; suggestion?: string } | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const fields = { displayName: useRef<HTMLInputElement>(null), username: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null) };
  const config = useAuthConfig(endpoint);
  const register = mode === "register" && config.registration;

  useEffect(() => { if (!config.registration && mode === "register") onModeChange("login"); }, [config.registration, mode, onModeChange]);
  useEffect(() => {
    const { message, cleanedSearch } = readGoogleErrorFromSearch(window.location.search);
    if (message === null) return;
    setGoogleError(message);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${cleanedSearch}${window.location.hash}`);
  }, []);

  const submit = async () => {
    if (busy) return;
    setGoogleError(null);
    const submission: AuthSubmission = { mode: register ? "register" : "login", username: names.username, password, displayName: names.displayName };
    const missing = submissionProblem(submission);
    if (missing) { setProblem({ problem: missing.text }); fields[missing.field].current?.focus(); return; }
    setProblem(null);
    setProblem(await onSubmit(submission));
  };
  const change = () => { setProblem(null); setGoogleError(null); onModeChange(register ? "login" : "register"); };

  return <>
    <EntryCard className={register ? "auth-card is-register" : "auth-card"} title={say(register ? "who.registerTitle" : "who.signInTitle")} onSubmit={() => void submit()}
      sub={invitation ? <><strong>{invitation}</strong> {say(config.registration ? "who.invited" : "who.invitedOnly")}</> : register ? undefined : say("who.signInText")}>
      {googleError && <EntryProblem text={googleError} />}
      {register ? <NameFields compact entry={names} onChange={setNames} displayRef={fields.displayName} usernameRef={fields.username} />
        : <TextField label={say("who.signInName")} inputRef={fields.username} autoComplete="username" exact maxLength={USERNAME_MAX_CHARACTERS} value={names.username} onChange={(name) => setNames(withUsername(names, name))} />}
      <PasswordField key={register ? "register" : "login"} iconOnly label={say("who.password")} help={register ? ACCOUNT_WORDS.passwordRule : undefined} autoComplete={register ? "new-password" : "current-password"} inputRef={fields.password} value={password} onChange={setPassword} />
      {problem && <EntryProblem text={problem.problem} />}
      {problem?.suggestion && <Button icon="tick" word={say("who.take", { name: problem.suggestion })} onPress={() => { setNames(withUsername(names, problem.suggestion!)); setProblem(null); }} />}
      <Button wide submit kind="main" busy={busy} word={busy ? say("who.wait") : say(register ? "who.register" : "entry.signIn")} />
      {config.google && <><div className="e-or" role="separator">{say("who.or")}</div><GoogleSignInButton endpoint={endpoint} disabled={busy} /></>}
      <div className="e-buttons">
        {config.registration && <Button wide busy={busy} word={say(register ? "who.haveAccount" : "who.register")} onPress={change} />}
        {!register && <Button wide busy={busy} word={say("entry.forgot")} onPress={() => onForgot(names.username.trim())} />}
      </div>
    </EntryCard>
    <footer className="auth-credit" lang="en">created by Prapawity</footer>
  </>;
}
