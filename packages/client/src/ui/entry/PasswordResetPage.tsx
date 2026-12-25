import { useEffect, useRef, useState } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { ACCOUNT_WORDS } from "./account";
import { EntryCard, EntryPage, EntryProblem } from "./EntryPage";
import { EntryWait } from "./EntryWait";
import { passwordProblem, readResetLink, RESET_LINK_MINUTES, saveResetPassword, signOtherPersonOut, stepToSignIn, type SignInStep } from "./newPassword";
import { PasswordField } from "./PasswordField";
import { usePatientLoad } from "./usePatientLoad";

type Props = { endpoint: string; token: string; onSignIn(username: string): void; onForgot(): void; /** Somebody else is signed in here and stays so. */ onStay(): void };

/** The page behind a link for a new password. It checks the link first, and says at the end that it worked. */
export function PasswordResetPage({ endpoint, token, onSignIn, onForgot, onStay }: Props) {
  const say = useWords(), [link, setLink] = useState<{ username: string } | null>(null);
  const [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null), [done, setDone] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const looking = usePatientLoad(token, (signal) => readResetLink(endpoint, token, { signal }), setLink, say("pass.notChecked"));
  const submit = async () => {
    if (busy) return;
    const wrong = passwordProblem(password);
    if (wrong) { setProblem(wrong); field.current?.focus(); return; }
    setBusy(true); setProblem(null);
    const answer = await saveResetPassword(endpoint, token, password);
    setBusy(false);
    if ("problem" in answer) { setProblem(answer.problem); return; }
    setPassword(""); setDone(true);
  };
  if (looking.state.phase !== "done") return <EntryWait label={say("pass.looking")} state={looking.state} onTryNow={looking.tryNow} />;
  if (!link) return <DeadResetLink onForgot={onForgot} onSignIn={() => onSignIn("")} />;
  if (done) return <PasswordSaved endpoint={endpoint} username={link.username} onSignIn={() => onSignIn(link.username)} onStay={onStay} />;
  return <EntryPage><EntryCard title={say("pass.title")} sub={say("pass.for", { name: link.username })} onSubmit={() => void submit()}>
    <input type="text" name="username" autoComplete="username" value={link.username} readOnly hidden />
    <PasswordField label={say("pass.next")} help={ACCOUNT_WORDS.passwordRule} autoComplete="new-password" inputRef={field} value={password} onChange={setPassword} />
    {problem && <EntryProblem text={problem} />}
    <Button wide submit kind="main" icon="save" word={say("pass.save")} busy={busy} />
  </EntryCard></EntryPage>;
}

export function DeadResetLink({ onForgot, onSignIn }: { onForgot(): void; onSignIn(): void }) {
  const say = useWords();
  return <EntryPage><EntryCard title={say("pass.deadTitle")}><p role="alert">{say("pass.dead", { minutes: RESET_LINK_MINUTES })}</p>
    <div className="e-buttons"><Button wide kind="main" word={say("pass.newLink")} onPress={onForgot} /><Button wide word={say("entry.signIn")} onPress={onSignIn} /></div>
  </EntryCard></EntryPage>;
}

type SavedProps = { endpoint: string; username: string; onSignIn(): void; onStay(): void; /** For tests: where the page starts. */ first?: SignInStep };
/** Stays until the person goes on. A keeper may have lent the computer, so it looks who is signed in here before the sign-in form opens. */
export function PasswordSaved({ endpoint, username, onSignIn, onStay, first }: SavedProps) {
  const say = useWords(), [step, setStep] = useState<SignInStep | null>(first ?? null), [other, setOther] = useState(first?.step === "otherPerson" ? first.username : null), [busy, setBusy] = useState(false), goOn = useRef<HTMLButtonElement>(null);
  useEffect(() => goOn.current?.focus(), []);
  const go = async (work: Promise<SignInStep>) => {
    setBusy(true);
    const next = await work;
    setBusy(false);
    if (next.step === "signIn") { onSignIn(); return; }
    if (next.step === "otherPerson") setOther(next.username);
    setStep(next);
  };
  return <EntryPage><EntryCard title={say("pass.doneTitle")}><p role="status">{say("pass.done")}</p>
    {other && <p role="alert">{say("pass.other", { name: other })}</p>}
    {step?.step === "problem" && <EntryProblem text={step.text} />}
    <div className="e-buttons">
      <Button wide kind="main" buttonRef={goOn} busy={busy} word={other ? say("pass.switchPerson", { name: other }) : say("entry.signIn")} onPress={() => void go(other
        ? signOtherPersonOut(endpoint)
        : stepToSignIn(endpoint, username))} />
      {other && <Button wide word={say("pass.stay", { name: other })} busy={busy} onPress={onStay} />}
    </div>
  </EntryCard></EntryPage>;
}
