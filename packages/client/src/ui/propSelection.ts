/** The props editor's selection: one primary prop (action menu, inspector) plus extra props picked with Shift-click. */
export type PropSelection = { primary: string | null; extra: readonly string[] };

export const emptyPropSelection: PropSelection = { primary: null, extra: [] };

/** Applies a click on a prop (or on empty map, `id` null). Shift-click adds or removes a prop; a plain click selects one. */
export function selectProp(selection: PropSelection, id: string | null, additive: boolean): PropSelection {
  if (!additive || !id) return { primary: id, extra: [] };
  if (!selection.primary) return { primary: id, extra: [] };
  if (id === selection.primary) return selection.extra.length ? { primary: selection.extra[0]!, extra: selection.extra.slice(1) } : emptyPropSelection;
  return selection.extra.includes(id) ? { ...selection, extra: selection.extra.filter((item) => item !== id) } : { ...selection, extra: [...selection.extra, id] };
}

/** Every selected prop id, primary first. */
export const selectedPropIds = (selection: PropSelection) => (selection.primary ? [selection.primary, ...selection.extra] : []);

type Placed = { id: string; x: number; z: number };

/**
 * Moves a whole selection by the drag of one of its props: every selected prop shifts by the same offset. Returns the
 * moved props, or null when any of them would break the placement check (the group then stays put together).
 */
export function moveSelection<T extends Placed>(props: readonly T[], ids: readonly string[], draggedId: string, to: { x: number; z: number }, refused: (moved: T, others: readonly T[]) => boolean): T[] | null {
  const dragged = props.find((prop) => prop.id === draggedId);
  if (!dragged) return null;
  const dx = to.x - dragged.x, dz = to.z - dragged.z;
  const chosen = new Set(ids);
  const moved = props.map((prop) => (chosen.has(prop.id) ? { ...prop, x: prop.x + dx, z: prop.z + dz } : prop));
  return moved.some((prop) => chosen.has(prop.id) && refused(prop, moved)) ? null : moved;
}

/** Applies a box selection. Shift adds the boxed props to the current selection; otherwise they replace it. */
export function selectProps(selection: PropSelection, ids: readonly string[], additive: boolean): PropSelection {
  const merged = additive ? [...selectedPropIds(selection), ...ids.filter((id) => !selectedPropIds(selection).includes(id))] : [...ids];
  return merged.length ? { primary: merged[0]!, extra: merged.slice(1) } : (additive ? selection : emptyPropSelection);
}
