import { useSyncExternalStore } from "react";
import { useDayWriter } from "../words/useDayWriter";
import type { RoomLayout } from "@gammyverse/shared";
import { Button, Icon } from "../kit";
import { CalmDialog } from "../workspace/CalmDialog";
import { EDITOR_WORDS, listNames } from "./editorWords";
import type { LeaveGuard } from "./leaveGuard";
import type { Editor } from "./useEditor";


/** Asked on every way out while there is unsaved work. Esc and "Go on" keep the work. */
export function LeaveQuestionDialog({ guard }: { guard: LeaveGuard }) {
  const question = useSyncExternalStore(guard.subscribe, guard.read);
  if (!question) return null;
  return <CalmDialog width="narrow" title={EDITOR_WORDS.leaveTitle[question.kind]} onClose={guard.goOn}>
    <p>{EDITOR_WORDS.leaveText(question.what)}</p>
    <Button wide kind="main" icon="tick" word={question.saving ? EDITOR_WORDS.saving : EDITOR_WORDS.save[question.kind]} busy={question.saving} onPress={() => void guard.save()} />
    <Button wide word={EDITOR_WORDS.goOn} stopped={question.saving} onPress={guard.goOn} />
    <Button wide kind="danger" icon="trash" word={EDITOR_WORDS.doNotKeep} stopped={question.saving} onPress={guard.doNotKeep} />
  </CalmDialog>;
}

/** After a reload or a crash: the work of last time, before the editor opens. Esc decides nothing, so the work stays. */
function StoredWorkDialog({ at, what, onGoOn, onDrop, onClose }: { at: string; what: string; onGoOn(): void; onDrop(): void; onClose(): void }) {
  return <CalmDialog width="narrow" title={EDITOR_WORDS.storedTitle} onClose={onClose}>
    <p>{EDITOR_WORDS.storedText(useDayWriter().time(at), what)}</p>
    <Button wide kind="main" icon="tick" word={EDITOR_WORDS.storedGoOn} onPress={onGoOn} />
    <Button wide kind="danger" icon="trash" word={EDITOR_WORDS.storedDrop} onPress={onDrop} />
  </CalmDialog>;
}

export function StoredWorkOffer<T>({ editor, names, onClose }: { editor: Editor<T>; names(base: T, draft: T): string[]; onClose?(): void }) {
  if (!editor.offer) return null;
  const { stored } = editor.offer;
  return <StoredWorkDialog at={stored.at} what={listNames(names(stored.base, stored.draft))} onGoOn={editor.resume} onDrop={editor.dropStored} onClose={() => { editor.decideLater(); onClose?.(); }} />;
}

/** Two people changed the map. Neither way loses anything: join both, or keep mine beside the newest. */
export function MapConflictNotice({ editor }: { editor: Editor<RoomLayout> }) {
  if (!editor.conflict) return null;
  return <div className="k-card editor-conflict" role="alert">
    <p>{EDITOR_WORDS.conflict(editor.conflict.person)}{editor.note && ` ${editor.note}`}</p>
    <Button kind="main" icon="tick" word={EDITOR_WORDS.join} busy={editor.settling} onPress={() => void editor.settle("join")} />
    <Button word={EDITOR_WORDS.keepMine} stopped={editor.settling} onPress={() => void editor.settle("keepMine")} />
  </div>;
}

/** The one place, right beside Save, that says whether the work is saved and what to do when it is not. */
export function SaveMessage({ editor, extra, hint }: { editor: Pick<Editor<unknown>, "problem" | "saving" | "dirty" | "note" | "save">; /** Something that did not work just now. */ extra?: string | null; hint?: string | null }) {
  const bad = Boolean(editor.problem || extra), text = editor.problem?.text ?? extra ?? hint ?? editor.note ?? (editor.dirty ? EDITOR_WORDS.notSaved : EDITOR_WORDS.nothingNew);
  return <span className={`editor-message${bad ? " k-problem" : ""}`} role={bad ? "alert" : "status"}>{bad && <Icon name="warn" />}<span>{text}</span>
    {editor.problem && <Button icon="turn" word={EDITOR_WORDS.tryAgain} busy={editor.saving} onPress={() => void editor.save(true)} />}
  </span>;
}
