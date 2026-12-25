/** Tools stand two in a row; a pair such as "Quieter" and "Louder" needs a whole row. */
export interface Tool<T> { readonly cells: 1 | 2; readonly tool: T }

/** Shares the tools out so that each page and its one button for the way on, or back, have no more than this many cells. Everything stays in its order. */
export function toolPages<T>(tools: readonly Tool<T>[], cells: number): readonly (readonly T[])[] {
  const pages: T[][] = [[]];
  let used = 0;
  for (const { cells: needs, tool } of tools) {
    // A pair begins a new row, so a single tool before it leaves a gap.
    const start = needs === 2 ? used + used % 2 : used;
    if (start + needs > cells - 1 && pages.at(-1)!.length > 0) { pages.push([tool]); used = needs; } else { pages.at(-1)!.push(tool); used = start + needs; }
  }
  return pages;
}
