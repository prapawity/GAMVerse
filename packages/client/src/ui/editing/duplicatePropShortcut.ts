type DuplicateKey = Pick<KeyboardEvent, "metaKey" | "ctrlKey" | "key" | "preventDefault">;
type KeyTarget = Pick<Window, "addEventListener" | "removeEventListener">;
/** Preserve the existing bookmark-shortcut policy, including typing, repeated keys and other modifiers. */
export function duplicatePropKey(event: DuplicateKey, duplicate: () => boolean): void {
  if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "d") return;
  if (duplicate()) event.preventDefault();
}
export function listenForDuplicateProp(target: KeyTarget, duplicate: () => boolean) {
  const onKey = (event: KeyboardEvent) => duplicatePropKey(event, duplicate);
  target.addEventListener("keydown", onKey);
  return () => target.removeEventListener("keydown", onKey);
}

/** A map-building selection alone never takes the furniture editor's bookmark shortcut. */
export function duplicateSelected(open: boolean, selectedId: string | null, duplicate: (id: string) => void): boolean {
  if (!open || !selectedId) return false;
  duplicate(selectedId);
  return true;
}
