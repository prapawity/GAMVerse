import { useId, useRef, useState, type FormEvent } from "react";
import { WorkspaceDialog } from "../workspace/WorkspaceDialog";
import { ACCOUNT_WORDS } from "./account";
import { changePassword, PASSWORD_WORDS, passwordProblem } from "./newPassword";
import { PasswordField } from "./PasswordField";

const WORDS = { title: "Change password", save: "Save the new password", saving: "Saving…", close: "Close", done: "Done" };

/** What is typed lives only as long as the dialog, so nobody finds it later on a shared computer. */
export function PasswordDialog<User>({ endpoint, username, onChanged, onClose }: { endpoint: string; username: string; onChanged(user: User): void; onClose(): void }) {
  const [current, setCurrent] = useState(""), [next, setNext] = useState(""), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null), [done, setDone] = useState(false);
  const currentRef = useRef<HTMLInputElement>(null), nextRef = useRef<HTMLInputElement>(null), id = useId();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!current) { setProblem(ACCOUNT_WORDS.passwordMissing); currentRef.current?.focus(); return; }
    const wrong = passwordProblem(next);
    if (wrong) { setProblem(wrong); nextRef.current?.focus(); return; }
    setBusy(true); setProblem(null);
    const answer = await changePassword<User>(endpoint, current, next);
    setBusy(false);
    if ("problem" in answer) { setProblem(answer.problem); return; }
    setCurrent(""); setNext(""); setDone(true);
    if (answer.user) onChanged(answer.user);
  };
  return <WorkspaceDialog labelledBy={id} onClose={onClose} initialFocusRef={currentRef} className="password-settings-dialog">
    <form className="manager-dialog password-dialog" noValidate onSubmit={(event) => void submit(event)}>
      <button type="button" className="manager-close" aria-label={WORDS.close} onClick={onClose}>×</button><h2 id={id}>{WORDS.title}</h2>
      {done ? <><p className="entry-note" role="status">{PASSWORD_WORDS.changed}</p><button type="button" className="lobby-button primary" autoFocus onClick={onClose}>{WORDS.done}</button></> : <>
        <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
        <PasswordField label={PASSWORD_WORDS.current} autoComplete="current-password" inputRef={currentRef} value={current} onChange={setCurrent} />
        <PasswordField label={PASSWORD_WORDS.next} hint={ACCOUNT_WORDS.passwordRule} autoComplete="new-password" inputRef={nextRef} value={next} onChange={setNext} />
        <p className="entry-note">{PASSWORD_WORDS.before}</p>
        {problem && <p className="entry-problem" role="alert">{problem}</p>}
        <button className="lobby-button primary" type="submit" disabled={busy}>{busy ? WORDS.saving : WORDS.save}</button></>}
    </form>
  </WorkspaceDialog>;
}
