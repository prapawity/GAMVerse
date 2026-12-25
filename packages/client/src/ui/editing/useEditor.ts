import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import { changeDraft, changeEveryStep, historyKey, redoDraft, startHistory, undoDraft, type DraftHistory } from "./draftHistory";
import { listNames } from "./editorWords";
import type { UnsavedWork } from "./leaveGuard";
import { sameContent } from "./mapMerge";
import type { SaveProblem } from "./saveWork";
import { STORE_DELAY_MS, storedWork, type EditorKind, type StoredWork } from "./storedWork";

/** While a save is waiting for the line, it is tried again this often, and at once when the browser is online again. */
export const SAVE_RETRY_MS = 15_000;
/** A confirmation stays readable this long. */
export const EDITOR_NOTE_MS = 8_000;

type WorkOf = { map: RoomLayout; props: RoomLayoutProp[] };
export type SendOutcome<T> =
  | { kind: "saved"; value: T; version: number; note: string; /** Something for the person to look at first. */ stay: boolean }
  | { kind: "conflict"; newest: T; version: number; person: string | null }
  | { kind: "problem"; problem: SaveProblem; base: T; version: number };
type Conflict<T> = { newest: T; version: number; person: string | null };
type Session<T> = { base: T; history: DraftHistory<T>; version: number; store: ReturnType<typeof storedWork> | null };
type Options<T> = {
  names(base: T, draft: T): string[];
  send(base: T, draft: T, version: number): Promise<SendOutcome<T>>;
  /** Called after the editor closed, whatever the reason. */
  onClosed(): void;
};

const TEXT_FIELDS = "textarea, [contenteditable=''], [contenteditable=true], input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=button])";

/**
 * One open editor with work that others do not see yet: undo and redo, saving, trying again, the copy in the browser,
 * and what is needed to ask before leaving. The map editor and the furniture editor are both one of these.
 */
export function useEditor<Kind extends EditorKind>(kind: Kind, officeId: string | null, username: string | null, options: Options<WorkOf[Kind]>) {
  type T = WorkOf[Kind];
  const session = useRef<Session<T> | null>(null);
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [problem, setProblem] = useState<SaveProblem | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [conflict, setConflict] = useState<Conflict<T> | null>(null);
  const [offer, setOffer] = useState<{ stored: StoredWork<T>; newest: T; version: number } | null>(null);
  const live = useRef(options); live.current = options;
  const place = useRef({ officeId, username }); place.current = { officeId, username };

  const actions = useMemo(() => {
    const set = (next: Session<T> | null) => { if (next !== session.current) { session.current = next; redraw(); } };
    const isDirty = () => Boolean(session.current && !sameContent(session.current.base, session.current.history.present));
    const start = (base: T, draft: T, version: number) => {
      const { officeId: office, username: person } = place.current;
      setProblem(null); setConflict(null); setOffer(null);
      set({ base, version, history: changeDraft(startHistory(base), draft), store: office && person ? storedWork(kind, office, person) as Session<T>["store"] : null });
    };
    const flush = () => {
      const open = session.current;
      if (open && isDirty()) open.store?.write({ base: open.base, draft: open.history.present, version: open.version } as never);
    };
    /** `keep`: the work was neither saved nor given up, so its copy in the browser stays for the next time. */
    const close = (keep = false) => {
      const wasOpen = session.current;
      if (keep) flush(); else wasOpen?.store?.clear();
      setProblem(null); setConflict(null); setOffer(null);
      set(null);
      if (wasOpen) live.current.onClosed();
    };
    const change = (next: T | ((current: T) => T), key?: string) => {
      const open = session.current;
      if (open) set({ ...open, history: changeDraft(open.history, typeof next === "function" ? (next as (current: T) => T)(open.history.present) : next, key) });
    };
    const step = (move: (history: DraftHistory<T>) => DraftHistory<T>) => { const open = session.current; if (open && !savingRef.current) set({ ...open, history: move(open.history) }); };
    /** True when the server has everything. The editor closes then, unless `stay` is set or there is something to read. */
    const save = async (stay = false): Promise<boolean> => {
      const open = session.current;
      if (!open || savingRef.current) return false;
      if (!isDirty()) { if (!stay) close(); return true; }
      savingRef.current = true; setSaving(true); setProblem(null);
      try {
        const sent = open.history.present, outcome = await live.current.send(open.base, sent, open.version);
        const now = session.current;
        if (!now) return outcome.kind === "saved";
        if (outcome.kind === "conflict") { setConflict(outcome); return false; }
        if (outcome.kind === "problem") { set({ ...now, base: outcome.base, version: outcome.version }); setProblem(outcome.problem); return false; }
        // What was changed while the save was on its way stays as unsaved work on top of it.
        const untouched = now.history.present === sent;
        set({ ...now, base: outcome.value, version: outcome.version, history: untouched ? startHistory(outcome.value) : now.history });
        setNote(outcome.note);
        if (untouched && !stay && !outcome.stay) close();
        return true;
      } finally { savingRef.current = false; setSaving(false); }
    };
    return {
      opened: () => session.current !== null, isDirty, change, save, close, flush, setProblem, setNote,
      draft: () => session.current?.history.present ?? null,
      base: () => session.current?.base ?? null,
      undo: () => step(undoDraft), redo: () => step(redoDraft),
      /** Opens the editor, or offers unsaved work of last time first. */
      open: (newest: T, version: number) => {
        const { officeId: office, username: person } = place.current;
        const stored = office && person ? storedWork(kind, office, person).read() as StoredWork<T> | null : null;
        if (stored && !sameContent(stored.base, stored.draft)) setOffer({ stored, newest, version }); else start(newest, newest, version);
      },
      restart: start,
      /** The office changed under an open editor. Untouched work follows; otherwise only what is nobody's edit is taken over. */
      receive: (newest: T, version: number, take: (step: T) => T) => {
        const open = session.current;
        if (!open) return;
        if (isDirty() || savingRef.current || open.history.future.length > 0) set(((history) => (history === open.history ? open : { ...open, base: take(open.base), history }))(changeEveryStep(open.history, take)));
        else if (sameContent(open.base, newest)) { if (open.version !== version) set({ ...open, version }); }
        else set({ ...open, base: newest, version, history: startHistory(newest) });
      },
    };
  }, [kind]);

  const open = session.current, base = open?.base ?? null, draft = open?.history.present ?? null;
  const dirty = useMemo(() => Boolean(base && draft && !sameContent(base, draft)), [base, draft]);

  useEffect(() => {
    if (!open) return;
    if (!dirty) { open.store?.clear(); setProblem(null); return; }
    const timer = setTimeout(actions.flush, STORE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [base, draft, dirty]);
  useEffect(() => {
    if (!dirty) return;
    // The browser shows its own question here; no page may choose the words.
    const ask = (event: BeforeUnloadEvent) => { actions.flush(); event.preventDefault(); };
    window.addEventListener("beforeunload", ask); window.addEventListener("pagehide", actions.flush);
    return () => { window.removeEventListener("beforeunload", ask); window.removeEventListener("pagehide", actions.flush); };
  }, [dirty, actions]);
  useEffect(() => {
    if (!problem?.retry) return;
    const again = () => { void actions.save(true); };
    const timer = setInterval(again, SAVE_RETRY_MS);
    window.addEventListener("online", again);
    return () => { clearInterval(timer); window.removeEventListener("online", again); };
  }, [problem, actions]);
  useEffect(() => { if (!note) return; const timer = setTimeout(() => setNote(null), EDITOR_NOTE_MS); return () => clearTimeout(timer); }, [note]);
  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      const move = historyKey(event);
      if (!move || document.querySelector("dialog[open]") || event.target instanceof Element && event.target.closest(TEXT_FIELDS)) return;
      event.preventDefault(); event.stopPropagation();
      actions[move]();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isOpen, actions]);

  const work = (): UnsavedWork | null => {
    const now = session.current;
    return now && actions.isDirty() ? { kind, what: listNames(live.current.names(now.base, now.history.present)), save: () => actions.save(), drop: () => actions.close() } : null;
  };
  return { ...actions, value: draft, isOpen, dirty, saving, problem, note, conflict, setConflict, offer, setOffer, work,
    canUndo: Boolean(open?.history.past.length), canRedo: Boolean(open?.history.future.length) };
}
export type Editor<Kind extends EditorKind> = ReturnType<typeof useEditor<Kind>>;
