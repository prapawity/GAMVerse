import { useRef, useSyncExternalStore } from "react";
import type { RoomLayout } from "@gammyverse/shared";
import { WorkspaceDialog } from "../workspace/WorkspaceDialog";
import { EDITOR_WORDS, listNames } from "./editorWords";
import type { LeaveGuard } from "./leaveGuard";
import type { Editor } from "./useEditor";
import "./editing.css";

const WHEN = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Asked on every way out while there is unsaved work. Esc and the first button keep the work. */
export function LeaveQuestionDialog({ guard }: { guard: LeaveGuard }) {
  const question = useSyncExternalStore(guard.subscribe, guard.read), goOn = useRef<HTMLButtonElement>(null);
  if (!question) return null;
  return <WorkspaceDialog labelledBy="unsaved-work-title" onClose={guard.goOn} initialFocusRef={goOn}>
    <section className="manager-dialog editor-question" aria-describedby="unsaved-work-text">
      <h2 id="unsaved-work-title">{EDITOR_WORDS.leaveTitle[question.kind]}</h2>
      <p id="unsaved-work-text">{EDITOR_WORDS.leaveText(question.what)}</p>
      <div className="editor-question-actions">
        <button type="button" className="lobby-button primary" disabled={question.saving} onClick={() => void guard.save()}>{question.saving ? EDITOR_WORDS.saving : EDITOR_WORDS.save[question.kind]}</button>
        <button type="button" ref={goOn} className="lobby-button" disabled={question.saving} onClick={guard.goOn}>{EDITOR_WORDS.goOn}</button>
        <button type="button" className="lobby-button danger" disabled={question.saving} onClick={guard.doNotKeep}>{EDITOR_WORDS.doNotKeep}</button>
      </div>
    </section>
  </WorkspaceDialog>;
}

/** After a reload or a crash: the work of last time, before the editor opens. Esc decides nothing, so the work stays. */
function StoredWorkDialog({ when, what, onGoOn, onDrop, onClose }: { when: string; what: string; onGoOn(): void; onDrop(): void; onClose(): void }) {
  const goOn = useRef<HTMLButtonElement>(null);
  return <WorkspaceDialog labelledBy="stored-work-title" onClose={onClose} initialFocusRef={goOn}>
    <section className="manager-dialog editor-question">
      <h2 id="stored-work-title">{EDITOR_WORDS.storedTitle}</h2>
      <p>{EDITOR_WORDS.storedText(WHEN.format(new Date(when)), what)}</p>
      <div className="editor-question-actions">
        <button type="button" ref={goOn} className="lobby-button primary" onClick={onGoOn}>{EDITOR_WORDS.storedGoOn}</button>
        <button type="button" className="lobby-button danger" onClick={onDrop}>{EDITOR_WORDS.storedDrop}</button>
      </div>
    </section>
  </WorkspaceDialog>;
}

export function StoredWorkOffer<T>({ editor, names, onClose }: { editor: Editor<T>; names(base: T, draft: T): string[]; onClose?(): void }) {
  if (!editor.offer) return null;
  const { stored } = editor.offer;
  return <StoredWorkDialog when={stored.at} what={listNames(names(stored.base, stored.draft))} onGoOn={editor.resume} onDrop={editor.dropStored} onClose={() => { editor.decideLater(); onClose?.(); }} />;
}

/** Two people changed the map. Neither way loses anything: join both, or keep mine beside the newest. */
export function MapConflictNotice({ editor }: { editor: Editor<RoomLayout> }) {
  if (!editor.conflict) return null;
  return <div className="map-edit-conflict editor-message is-problem" role="alert">
    <span>{EDITOR_WORDS.conflict(editor.conflict.person)}{editor.note && ` ${editor.note}`}</span>
    <button type="button" className="lobby-button primary" disabled={editor.settling} onClick={() => void editor.settle("join")}>{EDITOR_WORDS.join}</button>
    <button type="button" className="lobby-button" disabled={editor.settling} onClick={() => void editor.settle("keepMine")}>{EDITOR_WORDS.keepMine}</button>
  </div>;
}

/** The one place, right beside Save, that says whether the work is saved and what to do when it is not. */
export function SaveMessage({ editor, extra, hint }: { editor: Pick<Editor<unknown>, "problem" | "saving" | "dirty" | "note" | "save">; /** Something that did not work just now. */ extra?: string | null; hint?: string | null }) {
  const text = editor.problem?.text ?? extra ?? hint ?? editor.note ?? (editor.dirty ? EDITOR_WORDS.notSaved : EDITOR_WORDS.nothingNew);
  return <span className={`editor-message${editor.problem || extra ? " is-problem" : ""}`} role={editor.problem || extra ? "alert" : "status"}>{text}
    {editor.problem && <button type="button" className="lobby-button" disabled={editor.saving} onClick={() => void editor.save(true)}>{EDITOR_WORDS.tryAgain}</button>}
  </span>;
}

export function UndoButtons({ editor }: { editor: Pick<Editor<unknown>, "undo" | "redo" | "canUndo" | "canRedo" | "saving"> }) {
  return <><button type="button" className="lobby-button quiet" title="Ctrl or Cmd and Z" disabled={!editor.canUndo || editor.saving} onClick={editor.undo}>{EDITOR_WORDS.undo}</button>
    <button type="button" className="lobby-button quiet" title="Ctrl or Cmd, Shift and Z" disabled={!editor.canRedo || editor.saving} onClick={editor.redo}>{EDITOR_WORDS.redo}</button></>;
}
