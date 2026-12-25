/**
 * Undo and redo for something that a person is building and has not saved yet. Every step is kept until the work is
 * saved or closed. The steps share what did not change, so a step costs little more than what it changed.
 */
export type DraftHistory<T> = {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
  /** Changes with the same key right after each other are one step, for example the letters of one word. */
  readonly key?: string;
};

export const startHistory = <T>(present: T): DraftHistory<T> => ({ past: [], present, future: [] });

export function changeDraft<T>(history: DraftHistory<T>, next: T, key?: string): DraftHistory<T> {
  if (next === history.present) return history;
  if (key !== undefined && key === history.key) return { ...history, present: next, future: [] };
  return { past: [...history.past, history.present], present: next, future: [], ...(key === undefined ? {} : { key }) };
}

export function undoDraft<T>(history: DraftHistory<T>): DraftHistory<T> {
  if (history.past.length === 0) return history;
  return { past: history.past.slice(0, -1), present: history.past.at(-1)!, future: [history.present, ...history.future] };
}

export function redoDraft<T>(history: DraftHistory<T>): DraftHistory<T> {
  const [next, ...future] = history.future;
  return next === undefined ? history : { past: [...history.past, history.present], present: next, future };
}

/** Puts a change that is not the person's own (a new desk owner) into every step, so that no undo takes it back. */
export function changeEveryStep<T>(history: DraftHistory<T>, change: (step: T) => T): DraftHistory<T> {
  const present = change(history.present), past = history.past.map(change), future = history.future.map(change);
  const same = present === history.present && past.every((step, index) => step === history.past[index]) && future.every((step, index) => step === history.future[index]);
  return same ? history : { ...history, past, present, future };
}

type KeyPress = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

/** Ctrl or Cmd with Z takes back, with Shift and Z, or with Y, brings again. A Thai keyboard sends no Latin letter, so there the place of the key counts. */
export function historyKey(event: KeyPress): "undo" | "redo" | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;
  const letter = /^[a-z]$/i.test(event.key) ? event.key.toLowerCase() : /^Key([A-Z])$/.exec(event.code)?.[1]?.toLowerCase();
  if (letter === "z") return event.shiftKey ? "redo" : "undo";
  return letter === "y" && !event.shiftKey ? "redo" : null;
}
