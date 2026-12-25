import { isSameDay } from "./clock";
import type { ChatFile, ChatMessage } from "./frameState";

export type ChatRow = { readonly kind: "day"; readonly id: string; readonly atMs: number } | { readonly kind: "new"; readonly id: string } | { readonly kind: "message"; readonly id: string; readonly message: ChatMessage } | { readonly kind: "file"; readonly id: string; readonly mine: boolean; readonly file: ChatFile };

/** The messages with a line for each day and one line above the first new message. A file has its own line, so that a page can end between words and file. */
export function chatRows(messages: readonly ChatMessage[]): readonly ChatRow[] {
  const rows: ChatRow[] = [];
  messages.forEach((message, at) => {
    const before = messages[at - 1];
    if (!before || !isSameDay(before.atMs, message.atMs)) rows.push({ kind: "day", id: `day ${message.id}`, atMs: message.atMs });
    if (message.isNew && !before?.isNew) rows.push({ kind: "new", id: "new" });
    rows.push({ kind: "message", id: message.id, message });
    message.files?.forEach((file, number) => rows.push({ kind: "file", id: `file ${message.id} ${number}`, mine: message.mine, file }));
  });
  return rows;
}

export interface RowSpan { readonly from: number; readonly to: number }
/** Whole rows that fit above the row "to" (not counted), so a page always ends with the lowest row one reads. A row that is taller than the room stands alone. */
export function rowsUpTo(heightsPx: readonly number[], to: number, roomPx: number, gapPx: number): RowSpan {
  if (to <= 0) return { from: 0, to: 0 };
  let from = to - 1, used = heightsPx[from];
  while (from > 0 && used + gapPx + heightsPx[from - 1] <= roomPx) { from -= 1; used += gapPx + heightsPx[from]; }
  return { from, to };
}

/** What a reader looks at. It stays while messages are added above and below. */
export interface ChatSight {
  /** The lowest row that is shown; null: the newest, and it goes on with every new message. */ readonly lowest: string | null;
  readonly first: string | null; readonly last: string | null;
  /** Somebody has written while I read further up. */ readonly news: boolean;
  /** I have asked for older messages; they are shown when they come. */ readonly waits: boolean;
}
export const NEWEST: ChatSight = { lowest: null, first: null, last: null, news: false, waits: false };
const isText = (row: ChatRow) => row.kind === "message" || row.kind === "file";

/** The sight after the messages have changed; the very same object when nothing changes for the reader. */
export function sightAfter(sight: ChatSight, messages: readonly ChatMessage[], rows: readonly ChatRow[]): ChatSight {
  const first = messages[0]?.id ?? null, last = messages.at(-1)?.id ?? null;
  if (first === sight.first && last === sight.last) return sight;
  const next = { ...sight, first, last };
  if (sight.waits && first !== sight.first) {
    const above = rows.slice(0, Math.max(0, rows.findIndex((row) => row.id === sight.first))).filter(isText).at(-1);
    return { ...next, waits: false, lowest: above?.id ?? sight.lowest };
  }
  const before = messages.findIndex((message) => message.id === sight.last), added = before < 0 ? [] : messages.slice(before + 1);
  if (added.some((message) => message.mine)) return { ...next, lowest: null, news: false, waits: false };
  return { ...next, news: sight.lowest !== null && (sight.news || added.length > 0) };
}

/** One page up: the page then ends with the row above the present one. At the top older messages are asked for. */
export const sightUp = (sight: ChatSight, rows: readonly ChatRow[], shown: RowSpan): ChatSight => shown.from > 0 ? { ...sight, lowest: rows[shown.from - 1].id } : { ...sight, waits: true };
export const sightDown = (sight: ChatSight): ChatSight => ({ ...sight, lowest: null, news: false, waits: false });
/** The row after the lowest one; a row that is gone (a message got its final number) counts as the newest. */
export const endOf = (sight: ChatSight, rows: readonly ChatRow[]): number => (sight.lowest === null ? -1 : rows.findIndex((row) => row.id === sight.lowest)) + 1 || rows.length;
