import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { historyKey } from "./draftHistory";
import { EditorSession, type EditorRules } from "./editorSession";
import { listNames } from "./editorWords";
import type { UnsavedWork } from "./leaveGuard";
import { sameContent } from "./mapMerge";
import { STORE_DELAY_MS, type EditorKind } from "./storedWork";

/** While a save is waiting for the line, it is tried again this often, and at once when the browser is online again. */
export const SAVE_RETRY_MS = 15_000;
/** A confirmation stays readable this long. */
export const EDITOR_NOTE_MS = 8_000;

const TEXT_FIELDS = "textarea, [contenteditable=''], [contenteditable=true], input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=button])";

/**
 * An EditorSession (editorSession.ts) on the screen: it draws again when something changed, and adds what only a page
 * has: the copy in the browser after a moment, the question before a reload, trying again, and the keys for undo.
 */
export function useEditor<T>(kind: EditorKind, rules: EditorRules<T>, names: (base: T, draft: T) => string[]) {
  const live = useRef(rules); live.current = rules;
  const session = useMemo(() => new EditorSession<T>({
    send: (...work) => live.current.send(...work), keepAside: async (...work) => await live.current.keepAside?.(...work) ?? false,
    join: rules.join, replay: rules.replay, take: rules.take, same: rules.same, store: (kind) => live.current.store(kind), onClosed: () => live.current.onClosed(),
  }), []);
  const { open, saving, settling, problem, note, conflict, offer } = useSyncExternalStore(session.subscribe, session.read);
  const base = open?.base ?? null, draft = open?.history.present ?? null;
  const dirty = useMemo(() => Boolean(base && draft && !sameContent(base, draft)), [base, draft]);

  useEffect(() => {
    if (!open) return;
    if (!dirty) { session.tidy(); return; }
    const timer = setTimeout(session.flush, STORE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [base, draft, dirty]);
  useEffect(() => {
    if (!dirty) return;
    // The browser shows its own question here; no page may choose the words.
    const ask = (event: BeforeUnloadEvent) => { session.flush(); event.preventDefault(); };
    window.addEventListener("beforeunload", ask); window.addEventListener("pagehide", session.flush);
    return () => { window.removeEventListener("beforeunload", ask); window.removeEventListener("pagehide", session.flush); };
  }, [dirty, session]);
  useEffect(() => {
    if (!problem?.retry) return;
    const again = () => { void session.save(true); };
    const timer = setInterval(again, SAVE_RETRY_MS);
    window.addEventListener("online", again);
    return () => { clearInterval(timer); window.removeEventListener("online", again); };
  }, [problem, session]);
  useEffect(() => { if (!note) return; const timer = setTimeout(() => session.setNote(null), EDITOR_NOTE_MS); return () => clearTimeout(timer); }, [note]);
  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      const move = historyKey(event);
      if (!move || document.querySelector("dialog[open]") || event.target instanceof Element && event.target.closest(TEXT_FIELDS)) return;
      event.preventDefault(); event.stopPropagation();
      session[move]();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isOpen, session]);

  const work = (): UnsavedWork | null => {
    const saved = session.base(), mine = session.draft();
    return saved && mine && session.isDirty() ? { kind, what: listNames(names(saved, mine)), save: () => session.save(), drop: () => session.close() } : null;
  };
  const { opened, showing, isDirty, change, save, close, suspend, layoutChanged, setNote, undo, redo, open: openEditor, receive, resume, dropStored, decideLater, settle } = session;
  return { opened, showing, isDirty, change, save, close, suspend, layoutChanged, setNote, undo, redo, open: openEditor, receive, resume, dropStored, decideLater, settle, work,
    value: draft, isOpen, dirty, saving, settling, problem, note, conflict, offer, canUndo: Boolean(open?.history.past.length), canRedo: Boolean(open?.history.future.length) };
}
export type Editor<T> = ReturnType<typeof useEditor<T>>;
