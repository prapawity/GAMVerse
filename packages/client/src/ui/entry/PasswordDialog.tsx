import { useRef, useState, type FormEvent } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { ACCOUNT_WORDS } from "./account";
import { EntryProblem } from "./EntryPage";
import { PasswordChanged } from "./PasswordChanged";
import { changePassword, passwordProblem } from "./newPassword";
import { PasswordField } from "./PasswordField";

/** What is typed lives only as long as the dialog, so nobody finds it later on a shared computer. */
export function PasswordDialog<User>({ endpoint, username, onChanged, onClose }: { endpoint: string; username: string; onChanged(user: User): void; onClose(): void }) {
  const say = useWords(), [current, setCurrent] = useState(""), [next, setNext] = useState(""), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null), [done, setDone] = useState(false);
  const currentRef = useRef<HTMLInputElement>(null), nextRef = useRef<HTMLInputElement>(null);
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
  return <CalmDialog title={say("pass.change")} width="narrow" initialFocusRef={currentRef} onClose={onClose}>
    {done ? <PasswordChanged onClose={onClose} /> : <form className="calm-form" noValidate onSubmit={(event) => void submit(event)}>
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <PasswordField label={say("pass.current")} autoComplete="current-password" inputRef={currentRef} value={current} onChange={setCurrent} />
      <PasswordField label={say("pass.next")} help={ACCOUNT_WORDS.passwordRule} autoComplete="new-password" inputRef={nextRef} value={next} onChange={setNext} />
      <p>{say("pass.before")}</p>
      {problem && <EntryProblem text={problem} />}
      <Button wide submit kind="main" icon="save" word={say("pass.save")} busy={busy} />
    </form>}
  </CalmDialog>;
}
