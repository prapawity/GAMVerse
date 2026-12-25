import { useRef, useState, type FormEvent } from "react";
import { BrandMark } from "../BrandMark";
import { ACCOUNT_WORDS } from "./account";
import { EntryWait } from "./EntryWait";
import { PASSWORD_WORDS, passwordProblem, readResetLink, RESET_LINK_MINUTES, saveResetPassword, signOtherPersonOut, stepToSignIn, type SignInStep } from "./newPassword";
import { PasswordField } from "./PasswordField";
import { usePatientLoad } from "./usePatientLoad";

const WORDS = {
  looking: "Looking at your link…",
  title: "Set a new password", intro: (username: string) => `For the sign-in name ${username}.`, save: "Save the new password", saving: "Saving…",
  doneTitle: "Your new password is saved", done: "Sign in with it now. All your devices have to sign in again.", signIn: "Sign in", checking: "One moment…",
  other: (here: string) => `${here} is still signed in in this browser.`, switchPerson: (here: string) => `Sign ${here} out and go on`, stay: (here: string) => `Stay signed in as ${here}`,
  deadTitle: "This link no longer works", dead: `A link for a new password works once and for ${RESET_LINK_MINUTES} minutes.`, newLink: "Ask for a new link",
};
type Props = { endpoint: string; token: string; onSignIn(username: string): void; onForgot(): void; /** Somebody else is signed in here and stays so. */ onStay(): void };

/** The page behind a link for a new password. It checks the link first, and says at the end that it worked. */
export function PasswordResetPage({ endpoint, token, onSignIn, onForgot, onStay }: Props) {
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
    if ("problem" in answer) { setProblem(answer.problem); return; }
    setPassword(""); setDone(true);
  };
  if (looking.state.phase !== "done") return <EntryWait label={WORDS.looking} state={looking.state} onTryNow={looking.tryNow} />;
  if (!link) return <DeadResetLink onForgot={onForgot} onSignIn={() => onSignIn("")} />;
  if (done) return <PasswordSaved endpoint={endpoint} username={link.username} onSignIn={() => onSignIn(link.username)} onStay={onStay} />;
  return <main className="auth-shell"><form className="auth-card" noValidate onSubmit={(event) => void submit(event)}><BrandMark /><h1>{WORDS.title}</h1><p>{WORDS.intro(link.username)}</p>
    <input type="text" name="username" autoComplete="username" value={link.username} readOnly hidden />
    <PasswordField label={PASSWORD_WORDS.next} hint={ACCOUNT_WORDS.passwordRule} autoComplete="new-password" inputRef={field} value={password} onChange={setPassword} />
    {problem && <p className="entry-problem" role="alert">{problem}</p>}
    <button className="auth-submit" type="submit" disabled={busy}>{busy ? WORDS.saving : WORDS.save}</button></form></main>;
}

export function DeadResetLink({ onForgot, onSignIn }: { onForgot(): void; onSignIn(): void }) {
  return <main className="auth-shell"><section className="auth-card"><BrandMark /><h1>{WORDS.deadTitle}</h1><p role="alert">{WORDS.dead}</p>
    <button type="button" className="auth-submit" autoFocus onClick={onForgot}>{WORDS.newLink}</button><button type="button" className="auth-switch" onClick={onSignIn}>{WORDS.signIn}</button></section></main>;
}

type SavedProps = { endpoint: string; username: string; onSignIn(): void; onStay(): void; /** For tests: where the page starts. */ first?: SignInStep };
/** Stays until the person goes on. A keeper may have lent the computer, so it looks who is signed in here before the sign-in form opens. */
export function PasswordSaved({ endpoint, username, onSignIn, onStay, first }: SavedProps) {
  const [step, setStep] = useState<SignInStep | null>(first ?? null), [other, setOther] = useState(first?.step === "otherPerson" ? first.username : null), [busy, setBusy] = useState(false);
  const go = async (work: Promise<SignInStep>) => {
    setBusy(true);
    const next = await work;
    setBusy(false);
    if (next.step === "signIn") { onSignIn(); return; }
    if (next.step === "otherPerson") setOther(next.username);
    setStep(next);
  };
  return <main className="auth-shell"><section className="auth-card"><BrandMark /><h1>{WORDS.doneTitle}</h1><p role="status">{WORDS.done}</p>
    {other && <p role="alert">{WORDS.other(other)}</p>}
    {step?.step === "problem" && <p className="entry-problem" role="alert">{step.text}</p>}
    <button type="button" className="auth-submit" autoFocus disabled={busy} onClick={() => void go(other ? signOtherPersonOut(endpoint) : stepToSignIn(endpoint, username))}>{busy ? WORDS.checking : other ? WORDS.switchPerson(other) : WORDS.signIn}</button>
    {other && <button type="button" className="auth-switch" disabled={busy} onClick={onStay}>{WORDS.stay(other)}</button>}
  </section></main>;
}
