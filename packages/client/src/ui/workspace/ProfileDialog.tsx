import { useId, useRef, useState, type FormEvent } from "react";
import { DISPLAY_NAME_MAX_CHARACTERS } from "@gammyverse/shared";
import { plainText, requestJson } from "../entry/plainRequest";
import { WorkspaceDialog } from "./WorkspaceDialog";

const WORDS = {
  title: "Profile", close: "Close profile", label: "The name others see", hint: "Any language. Leave it empty to show your sign-in name.",
  save: "Save", saving: "Saving…", saved: "Name saved. Others see it at once.", notSaved: "Could not save your name. Try again.", signInName: (username: string) => `Sign-in name: ${username}`,
};
type Props = { endpoint: string; username: string; nickname: string | null; onSaved(nickname: string | null): void; onClose(): void };

export function ProfileDialog({ endpoint, username, nickname, onSaved, onClose }: Props) {
  const [draft, setDraft] = useState(nickname ?? ""), [busy, setBusy] = useState(false), [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null);
  const field = useRef<HTMLInputElement>(null), id = useId();
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage(null);
    try {
      const result = await requestJson<{ nickname?: string | null }>(`${endpoint}/auth/nickname`, { method: "PATCH", body: { nickname: draft }, failure: WORDS.notSaved });
      setDraft(result.nickname ?? "");
      onSaved(result.nickname ?? null);
      setMessage({ text: WORDS.saved, problem: false });
    } catch (cause) { setMessage({ text: plainText(cause, WORDS.notSaved), problem: true }); }
    finally { setBusy(false); }
  };
  return <WorkspaceDialog labelledBy={`${id}-title`} onClose={onClose} initialFocusRef={field} className="profile-dialog profile-edit-dialog">
    <header className="profile-dialog-header"><h2 id={`${id}-title`}>{WORDS.title}</h2><button type="button" className="icon-button" aria-label={WORDS.close} onClick={onClose}>×</button></header>
    <form className="profile-dialog-content nickname-settings" noValidate onSubmit={(event) => void save(event)}>
      <p className="entry-note">{WORDS.signInName(username)}</p>
      <label htmlFor={id}>{WORDS.label}</label>
      <div><input ref={field} id={id} type="text" maxLength={DISPLAY_NAME_MAX_CHARACTERS} autoComplete="nickname" aria-describedby={`${id}-hint`} value={draft} onChange={(event) => { setDraft(event.target.value); setMessage(null); }} />
        <button type="submit" className="lobby-button" disabled={busy || draft === (nickname ?? "")}>{busy ? WORDS.saving : WORDS.save}</button></div>
      <small id={`${id}-hint`}>{WORDS.hint}</small>
      {message && <p className={message.problem ? "entry-problem" : "entry-note"} role={message.problem ? "alert" : "status"}>{message.text}</p>}
    </form>
  </WorkspaceDialog>;
}
