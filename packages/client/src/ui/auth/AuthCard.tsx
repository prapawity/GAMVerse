import { useEffect, useRef, useState, type FormEvent } from "react";
import { USERNAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { BrandMark } from "../BrandMark";
import { ACCOUNT_WORDS, submissionProblem, type AuthSubmission } from "../entry/account";
import { NameFields } from "../entry/NameFields";
import { NO_NAMES, withUsername } from "../entry/nameEntry";
import { PasswordField } from "../entry/PasswordField";
import type { AuthMode } from "./authMode";
import { EntrySettings } from "../settings/ScreenSettings";
import { readGoogleErrorFromSearch } from "./googleAuthErrors";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { useAuthConfig } from "./useAuthConfig";

export type { AuthMode, AuthSubmission };

const WORDS = {
  signInTitle: "Welcome back", signInText: "Sign in to meet your colleagues.", registerTitle: "Create your account", registerText: "One account for all your offices.",
  invited: "Create an account or sign in to come in.", invitedOnly: "Sign in to come in. New accounts are turned off at the moment.",
  signInName: "Sign-in name", password: "Password", forgot: "Forgotten password?", signIn: "Sign in", register: "Create account", busy: "Please wait…",
  toLogin: "I have an account already", toRegister: "I am new here", take: (name: string) => `Use ${name}`,
};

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

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setGoogleError(null);
    const submission: AuthSubmission = { mode: register ? "register" : "login", username: names.username, password, displayName: names.displayName };
    const missing = submissionProblem(submission);
    if (missing) { setProblem({ problem: missing.text }); fields[missing.field].current?.focus(); return; }
    setProblem(null);
    setProblem(await onSubmit(submission));
  };

  return (
    <form className="auth-card" noValidate onSubmit={(event) => void submit(event)}>
      <BrandMark />
      <EntrySettings />
      <h1>{register ? WORDS.registerTitle : WORDS.signInTitle}</h1>
      <p>{invitation ? <><strong>{invitation}</strong> {config.registration ? WORDS.invited : WORDS.invitedOnly}</> : register ? WORDS.registerText : WORDS.signInText}</p>
      {googleError && <p className="entry-problem auth-google-error" role="alert">{googleError}</p>}
      {config.google && <><GoogleSignInButton endpoint={endpoint} disabled={busy} /><div className="auth-divider" role="separator"><span>or</span></div></>}
      {register ? <NameFields entry={names} onChange={setNames} displayRef={fields.displayName} usernameRef={fields.username} />
        : <label>{WORDS.signInName}<input ref={fields.username} data-tutorial-target="auth-username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={USERNAME_MAX_CHARACTERS} value={names.username} onChange={(event) => setNames(withUsername(names, event.target.value))} /></label>}
      <PasswordField label={WORDS.password} tutorialTarget="auth-password" hint={register ? ACCOUNT_WORDS.passwordRule : undefined} autoComplete={register ? "new-password" : "current-password"} inputRef={fields.password} value={password} onChange={setPassword} />
      {problem && <p className="entry-problem" role="alert">{problem.problem}</p>}
      {problem?.suggestion && <div className="entry-buttons"><button type="button" onClick={() => { setNames(withUsername(names, problem.suggestion!)); setProblem(null); }}>{WORDS.take(problem.suggestion)}</button></div>}
      <button data-tutorial-target="auth-submit" className="auth-submit" type="submit" disabled={busy}>{busy ? WORDS.busy : register ? WORDS.register : WORDS.signIn}</button>
      {!register && <button className="auth-switch" type="button" onClick={() => onForgot(names.username.trim())}>{WORDS.forgot}</button>}
      {config.registration && <button className="auth-switch" type="button" onClick={() => { setProblem(null); setGoogleError(null); onModeChange(register ? "login" : "register"); }}>{register ? WORDS.toLogin : WORDS.toRegister}</button>}
    </form>
  );
}
