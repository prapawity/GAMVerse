/** Generated desk labels carry the team's full name before their individual desk number. Custom labels are left alone. */
export function teamNameFromDeskName(name: string): string | null {
  let at = name.length;
  while (at > 0) {
    const code = name.charCodeAt(at - 1);
    if (code < 48 || code > 57) break;
    at -= 1;
  }
  if (at === name.length || at === 0 || name[at - 1]!.trim() !== "") return null;
  while (at > 0 && name[at - 1]!.trim() === "") at -= 1;
  const markerEnd = at;
  while (at > 0 && name[at - 1]!.trim() !== "") at -= 1;
  const markerLength = markerEnd - at;
  if (markerLength !== 1 && markerLength !== 6) return null;
  const marker = name.slice(at, markerEnd);
  if (marker !== "·" && marker.toLowerCase() !== "office") return null;
  if (at === 0) return null;
  while (at > 0 && name[at - 1]!.trim() === "") at -= 1;
  return at > 0 ? name.slice(0, at) : null;
}

/** A retained booking can give a paired room its former Campus name. The desk labels still identify the team. */
export function teamHouseName(
  teamId: string,
  table: { id: string; name: string } | undefined,
  desks: readonly { name: string }[],
  paired: boolean,
): string {
  if (table && (!paired || table.id === `${teamId}-table`)) return table.name;
  return desks.map((zone) => teamNameFromDeskName(zone.name)).find((name) => name !== null) ?? table?.name ?? desks[0]?.name ?? teamId;
}
