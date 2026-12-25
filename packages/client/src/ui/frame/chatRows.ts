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
/** Whole rows that fit, counted from the newest: page 0 ends with the last message. A row that is taller than the room stands alone. */
export function pagesFromNewest(heightsPx: readonly number[], roomPx: number, gapPx: number): readonly RowSpan[] {
  const pages: RowSpan[] = [];
  for (let to = heightsPx.length; to > 0;) {
    let from = to - 1, used = heightsPx[from];
    while (from > 0 && used + gapPx + heightsPx[from - 1] <= roomPx) { from -= 1; used += gapPx + heightsPx[from]; }
    pages.push({ from, to });
    to = from;
  }
  return pages.length > 0 ? pages : [{ from: 0, to: 0 }];
}
