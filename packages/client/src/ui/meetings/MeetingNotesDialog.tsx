import { useEffect, useState, type FormEvent } from "react";
import { Button, TextField } from "../kit";
import { useDayWriter } from "../words/useDayWriter";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { putBack, takeOut, useRemovals } from "./undoRemoval";
import { MEETING_ACTION_ITEM_MAX_COUNT, MEETING_NOTES_MAX_CHARS, MEETING_TASK_WORDS, readMeetingActionItems, readMeetingNotes, writeMeetingActionItems, writeMeetingNotes, type MeetingActionItem } from "./meetingNotes";

const NOTE_ROWS = 6, TASK_LETTERS = 160, NAME_LETTERS = 48;

function getBrowserStorage() {
  try { return window.localStorage; }
  catch { return null; }
}

export function MeetingNotesDialog({ officeId, officeName, onClose }: { officeId: string; officeName: string; onClose(): void }) {
  const say = useWords(), write = useDayWriter();
  const [notes, setNotes] = useState(() => { const storage = getBrowserStorage(); return storage ? readMeetingNotes(storage, officeId) : ""; });
  const [saved, setSaved] = useState(() => Boolean(getBrowserStorage()));
  const [actionItems, setActionItems] = useState<MeetingActionItem[]>(() => { const storage = getBrowserStorage(); return storage ? readMeetingActionItems(storage, officeId) : []; });
  const [actionItemsSaved, setActionItemsSaved] = useState(() => Boolean(getBrowserStorage()));
  const [actionDraft, setActionDraft] = useState("");
  const [actionAssigneeDraft, setActionAssigneeDraft] = useState("");
  const [actionDueDraft, setActionDueDraft] = useState("");
  const removals = useRemovals<MeetingActionItem>();
  useEffect(() => {
    const storage = getBrowserStorage();
    setNotes(storage ? readMeetingNotes(storage, officeId) : "");
    setActionItems(storage ? readMeetingActionItems(storage, officeId) : []);
    setSaved(Boolean(storage));
    setActionItemsSaved(Boolean(storage));
    setActionDraft("");
    setActionAssigneeDraft("");
    setActionDueDraft("");
    removals.clear();
  }, [officeId]);
  const updateNotes = (value: string) => {
    const bounded = value.slice(0, MEETING_NOTES_MAX_CHARS);
    setNotes(bounded);
    const storage = getBrowserStorage();
    setSaved(storage ? writeMeetingNotes(storage, officeId, bounded) : false);
  };
  const updateActionItems = (next: MeetingActionItem[]) => {
    setActionItems(next);
    const storage = getBrowserStorage();
    setActionItemsSaved(storage ? writeMeetingActionItems(storage, officeId, next) : false);
  };
  const removeTask = (id: string) => {
    const { items, removed } = takeOut(actionItems, id);
    updateActionItems(items);
    if (removed) removals.offer(removed);
  };
  const removed = removals.latest, listFull = actionItems.length >= MEETING_ACTION_ITEM_MAX_COUNT;
  /** A task that is written but not yet added is kept too. */
  const close = () => { if (!listFull) addTask(); onClose(); };
  const addActionItem = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); addTask(); };
  const addTask = () => {
    const text = actionDraft.trim();
    if (!text) return;
    updateActionItems([...actionItems, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, text, done: false, ...(actionAssigneeDraft.trim() ? { assignee: actionAssigneeDraft.trim() } : {}), ...(actionDueDraft ? { dueAt: actionDueDraft } : {}) }]);
    setActionDraft("");
    setActionAssigneeDraft("");
    setActionDueDraft("");
  };
  const exportNotes = () => {
    if (!notes.trim() && actionItems.length === 0) return;
    const actionSection = actionItems.length ? `\n\n${say("book.tasks")}\n${actionItems.map(item => `${item.done ? "[x]" : "[ ]"} ${item.text}${item.assignee ? ` · ${say("book.taskWho", { name: item.assignee })}` : ""}${item.dueAt ? ` · ${say("book.taskWhen", { day: item.dueAt })}` : ""}`).join("\n")}` : "";
    const blob = new Blob([`${officeName}\n${say("book.notes")}\n\n${notes}${actionSection}\n`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gamverse-meeting-notes-${officeName.trim().replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "office"}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  const kept = saved && actionItemsSaved, open = actionItems.filter((item) => !item.done).length;
  return <CalmDialog title={say("book.title")} sub={say("book.private", { office: officeName })} width="usual" onClose={close} foot={<>
    <p role="status">{say(kept ? "book.saved" : "book.notSaved")} · {notes.length.toLocaleString("en")}/{MEETING_NOTES_MAX_CHARS.toLocaleString("en")}</p>
    <div className="calm-line"><Button icon="download" word={say("book.download")} stopped={!notes.trim() && actionItems.length === 0} onPress={exportNotes} /><Button kind="main" icon="tick" word={say("book.done")} onPress={close} /></div>
  </>}>
    <TextField first label={say("book.notes")} hint={say("book.hint")} rows={NOTE_ROWS} value={notes} maxLength={MEETING_NOTES_MAX_CHARS} onChange={updateNotes} />
    <section className="calm-part"><h3>{say("book.tasks")}{actionItems.length > 0 && ` · ${say("book.open", { number: open })}`}</h3>
      {actionItems.length > 0 && <ul className="calm-list">{actionItems.map((item) => <li key={item.id} className={`calm-line${item.done ? " calm-done" : ""}`}>
        <span>{item.text}{(item.assignee || item.dueAt) && <small>{[item.assignee && say("book.taskWho", { name: item.assignee }), item.dueAt && say("book.taskWhen", { day: write.day(item.dueAt) })].filter(Boolean).join(" · ")}</small>}</span>
        <Button icon={item.done ? "undo" : "tick"} word={say(item.done ? "undo" : "book.done")} onPress={() => updateActionItems(actionItems.map((action) => action.id === item.id ? { ...action, done: !action.done } : action))} />
        <Button kind="danger" icon="trash" word={say("furnish.delete")} onPress={() => removeTask(item.id)} /></li>)}</ul>}
      {removed && <p className="calm-line" role="status"><span>{MEETING_TASK_WORDS.removed(removed.item.text)}{listFull && ` ${MEETING_TASK_WORDS.listFull}`}</span>{!listFull && <Button icon="undo" word={say("undo")} onPress={() => { updateActionItems(putBack(actionItems, removed)); removals.settle(); }} />}</p>}
      <form className="calm-ask" onSubmit={addActionItem}>
        <TextField label={say("book.task")} value={actionDraft} maxLength={TASK_LETTERS} onChange={setActionDraft} />
        <TextField label={say("book.who")} value={actionAssigneeDraft} maxLength={NAME_LETTERS} onChange={setActionAssigneeDraft} />
        <label className="calm-line"><span>{say("book.when")}</span><input className="calm-address" type="date" value={actionDueDraft} onChange={(event) => setActionDueDraft(event.target.value)} /></label>
        <Button submit wide icon="plus" word={say("book.add")} stopped={!actionDraft.trim() || listFull} />
      </form>
    </section>
  </CalmDialog>;
}
