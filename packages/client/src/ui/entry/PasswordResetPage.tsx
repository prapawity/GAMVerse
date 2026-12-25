import { useRef, useState, type FormEvent } from "react";
import { BrandMark } from "../BrandMark";
import { ACCOUNT_WORDS } from "./account";
import { EntryWait } from "./EntryWait";
import { PASSWORD_WORDS, passwordProblem, readResetLink, RESET_LINK_MINUTES, saveResetPassword } from "./newPassword";
import { PasswordField } from "./PasswordField";
import { usePatientLoad } from "./usePatientLoad";

const WORDS = {
  looking: "Looking at your link…",
  title: "Set a new password", intro: (username: string) => `For the sign-in name ${username}.`, save: "Save the new password", saving: "Saving…",
  doneTitle: "Your new password is saved", done: "Sign in with it now. All your devices have to sign in again.", signIn: "Sign in",
  deadTitle: "This link no longer works", dead: `A link for a new password works once and for ${RESET_LINK_MINUTES} minutes.`, newLink: "Ask for a new link",
};
type Props = { endpoint: string; token: string; onSignIn(username: string): void; onForgot(): void };

/** The page behind a link for a new password. It checks the link first, and says at the end that it worked. */
export function PasswordResetPage({ endpoint, token, onSignIn, onForgot }: Props) {
  const [link, setLink] = useState<{ username: string } | null>(null);
  const [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null), [done, setDone] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const looking = usePatientLoad(token, (signal) => readResetLink(endpoint, token, { signal }), setLink, PASSWORD_WORDS.notChecked);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const wrong = passwordProblem(password);
    if (wrong) { setProblem(wrong); field.current?.focus(); return; }
    setBusy(true); setProblem(null);
    const answer = await saveResetPassword(endpoint, token, password);
    setBusy(false);
    if ("problem" in answer) setProblem(answer.problem);
    else { setPassword(""); setDone(true); }
  };
  if (looking.state.phase !== "done") return <EntryWait label={WORDS.looking} state={looking.state} onTryNow={looking.tryNow} />;
  if (!link) return <main className="auth-shell"><section className="auth-card"><BrandMark /><h1>{WORDS.deadTitle}</h1><p role="alert">{WORDS.dead}</p>
    <button type="button" className="auth-submit" autoFocus onClick={onForgot}>{WORDS.newLink}</button><button type="button" className="auth-switch" onClick={() => onSignIn("")}>{WORDS.signIn}</button></section></main>;
  if (done) return <main className="auth-shell"><section className="auth-card"><BrandMark /><h1>{WORDS.doneTitle}</h1><p role="status">{WORDS.done}</p>
    <button type="button" className="auth-submit" autoFocus onClick={() => onSignIn(link.username)}>{WORDS.signIn}</button></section></main>;
  return <main className="auth-shell"><form className="auth-card" noValidate onSubmit={(event) => void submit(event)}><BrandMark /><h1>{WORDS.title}</h1><p>{WORDS.intro(link.username)}</p>
    <input type="text" name="username" autoComplete="username" value={link.username} readOnly hidden />
    <PasswordField label={PASSWORD_WORDS.next} hint={ACCOUNT_WORDS.passwordRule} autoComplete="new-password" inputRef={field} value={password} onChange={setPassword} />
    {problem && <p className="entry-problem" role="alert">{problem}</p>}
    <button className="auth-submit" type="submit" disabled={busy}>{busy ? WORDS.saving : WORDS.save}</button></form></main>;
}
