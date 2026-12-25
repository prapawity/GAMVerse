export type PropActionMenu = { id: string; x: number; y: number };

/** The menu with Move, Rotate and Delete always belongs to the framed thing, also when a copy or an undo changed what is framed. */
export function menuOfSelected(menu: PropActionMenu | null, selectedId: string | null | undefined): PropActionMenu | null {
  if (!menu || !selectedId) return null;
  return menu.id === selectedId ? menu : { ...menu, id: selectedId };
}
