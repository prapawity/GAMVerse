import { useRef, useState, type FormEvent } from "react";
import { DISPLAY_NAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { EntryProblem } from "../entry/EntryPage";
import { plainText, requestJson } from "../entry/plainRequest";
import { Button, TextField } from "../kit";
import { sayNow } from "../words/sayNow";
import { useWords } from "../words/useWords";
import { CalmDialog } from "./CalmDialog";

type Props = { endpoint: string; username: string; nickname: string | null; onSaved(nickname: string | null): void; onClose(): void };

/** The name that others see. */
export function ProfileDialog({ endpoint, username, nickname, onSaved, onClose }: Props) {
  const say = useWords(), [draft, setDraft] = useState(nickname ?? ""), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false), [problem, setProblem] = useState<string | null>(null), field = useRef<HTMLInputElement>(null);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setSaved(false); setProblem(null);
    try {
      const result = await requestJson<{ nickname?: string | null }>(`${endpoint}/auth/nickname`, { method: "PATCH", body: { nickname: draft }, failure: sayNow("mine.notSaved") });
      setDraft(result.nickname ?? "");
      onSaved(result.nickname ?? null);
      setSaved(true);
    } catch (cause) { setProblem(plainText(cause, sayNow("mine.notSaved"))); }
    finally { setBusy(false); }
  };
  return <CalmDialog title={say("mine.showName")} sub={say("mine.signInName", { name: username })} width="narrow" initialFocusRef={field} onClose={onClose}>
    <form className="calm-form" noValidate onSubmit={(event) => void save(event)}>
      <TextField label={say("who.yourName")} help={say("mine.nameHelp")} inputRef={field} autoComplete="nickname" maxLength={DISPLAY_NAME_MAX_CHARACTERS} value={draft} onChange={(name) => { setDraft(name); setSaved(false); setProblem(null); }} />
      {saved && <p role="status">{say("mine.saved")}</p>}
      {problem && <EntryProblem text={problem} />}
      <Button wide submit kind="main" icon="save" word={say("mine.save")} busy={busy} stopped={draft === (nickname ?? "")} />
    </form>
  </CalmDialog>;
}
