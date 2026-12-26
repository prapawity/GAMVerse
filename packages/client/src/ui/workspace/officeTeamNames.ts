export const TEAM_NAMES_PER_PAGE = 6;
/** Keep original indices: search and pagination must never rename or reorder the saved teams. */
export function officeTeamPage(names: readonly string[], search: string, page: number, label: (index: number) => string, pinned: number | null = null) {
  const wanted = search.trim().toLocaleLowerCase();
  const found = names.map((name, index) => ({ name, index })).filter(row => row.index === pinned || !wanted || label(row.index).toLocaleLowerCase().includes(wanted) || row.name.toLocaleLowerCase().includes(wanted));
  const pages = Math.max(1, Math.ceil(found.length / TEAM_NAMES_PER_PAGE)), shown = Math.min(Math.max(0, page), pages - 1);
  return { pages, shown, total: found.length, rows: found.slice(shown * TEAM_NAMES_PER_PAGE, (shown + 1) * TEAM_NAMES_PER_PAGE) };
}
