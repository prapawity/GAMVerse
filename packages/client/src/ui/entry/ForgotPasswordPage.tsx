import { useId, useState } from "react";
import { USERNAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { BrandMark } from "../BrandMark";
import { GoogleSignInButton } from "../auth/GoogleSignInButton";
import { useAuthConfig } from "../auth/useAuthConfig";
import { forgottenPasswordText, RESET_LINK_MINUTES, whoCanHelp } from "./newPassword";

const WORDS = {
  title: "Forgotten password", google: "If your account is connected with Google, you need no password.",
  how: "You get a link for a new password. Nobody can see your old one.", minutes: `The link works once and for ${RESET_LINK_MINUTES} minutes, so open it at once.`,
  signInName: "Your sign-in name, if you know it", message: "Send this message:", copy: "Copy the message", copied: "Copied. Now send it.", notCopied: "Mark the message and copy it.", back: "Back to sign in",
};

/** No mail is sent. The page says who can make a link for a new password and gives a message that is ready to send. */
export function ForgotPasswordPage({ endpoint, username: known, onBack }: { endpoint: string; username: string; onBack(username: string): void }) {
  const [username, setUsername] = useState(known), [copied, setCopied] = useState<boolean | null>(null), config = useAuthConfig(endpoint), id = useId();
  const text = forgottenPasswordText(username);
  const copy = () => { void Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => setCopied(true), () => setCopied(false)); };
  return <section className="auth-card"><BrandMark /><h1>{WORDS.title}</h1>
    {config.google && <><p>{WORDS.google}</p><GoogleSignInButton endpoint={endpoint} disabled={false} /><div className="auth-divider" role="separator"><span>or</span></div></>}
    <p className="entry-note">{whoCanHelp(config.helpContact)} {WORDS.how} {WORDS.minutes}</p>
    <div className="entry-field"><label htmlFor={id}>{WORDS.signInName}</label><input id={id} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={USERNAME_MAX_CHARACTERS} value={username} onChange={(event) => { setUsername(event.target.value); setCopied(null); }} /></div>
    <p className="entry-note">{WORDS.message}</p><p className="entry-copy">{text}</p>
    <button type="button" className="auth-submit" onClick={copy}>{WORDS.copy}</button>
    {copied !== null && <p className="entry-note" role="status">{copied ? WORDS.copied : WORDS.notCopied}</p>}
    <button type="button" className="auth-switch" onClick={() => onBack(username.trim())}>{WORDS.back}</button>
  </section>;
}
