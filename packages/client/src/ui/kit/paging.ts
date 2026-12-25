/** Lists show whole rows and turn pages instead of scrolling. Pure numbers; Pages.tsx measures and draws. */
export interface RowBox { readonly top: number; readonly bottom: number }
export interface PageView { readonly page: number; readonly pages: number; readonly from: number; readonly to: number; readonly all: number }

const ROUNDING_PX = 1; // browsers place boxes on parts of a pixel

/**
 * Where each page begins. Rows are the boxes of all entries in one long list; tiles that stand side by side have the same top.
 * An entry taller than the room gets a page of its own.
 */
export function pageStarts(rows: readonly RowBox[], roomPx: number): number[] {
  const starts = [0];
  let start = 0;
  rows.forEach((row, index) => {
    if (index === start || row.bottom - rows[start].top <= roomPx + ROUNDING_PX) return;
    // The page breaks before the first entry of this line, so that tiles of one line stay together.
    const line = rows.findIndex((other, at) => at > start && other.top >= row.top - ROUNDING_PX);
    start = line > start ? line : index;
    starts.push(start);
  });
  return starts;
}

/** The page that shows the wanted entry: after the window has changed the reader still sees what they were reading. */
export function pageView(starts: readonly number[], all: number, wantedEntry: number): PageView {
  const last = starts.length - 1;
  let page = 0;
  while (page < last && starts[page + 1] <= wantedEntry) page += 1;
  return { page, pages: starts.length, from: starts[page], to: page < last ? starts[page + 1] : all, all };
}

/** The entry that must stay in view, for example the row that is open. id tells it apart from the others, at is its place in the list. */
export interface KeptEntry { readonly id: string; readonly at: number }
/** holds: false after the reader has turned the page away from it. */
export interface Kept { readonly id: string; readonly heightPx: number; readonly holds: boolean }

/** A newly chosen entry, and one that has just opened or closed, is brought into view again. Null: nothing is chosen. */
export function keepEntry(before: Kept | null, now: { readonly id: string; readonly heightPx: number } | null): Kept | null {
  if (!now) return null;
  const same = before !== null && before.id === now.id && Math.abs(before.heightPx - now.heightPx) <= ROUNDING_PX;
  return { ...now, holds: same ? before.holds : true };
}
