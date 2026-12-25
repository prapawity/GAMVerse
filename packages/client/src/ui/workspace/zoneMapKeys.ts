const TYPING_SELECTOR = 'input, textarea, select, [contenteditable="true"], [contenteditable=""]';

export const isTyping = (target: EventTarget | null): boolean =>
  typeof HTMLElement !== "undefined" && target instanceof HTMLElement && (target.isContentEditable || Boolean(target.closest(TYPING_SELECTOR)));

/**
 * M opens and closes the zone map, Escape closes it. The open map is a dialog of its own, so its keys are asked for
 * before all keys are blocked for dialogs; otherwise the key that opened it could not close it again.
 */
export function zoneMapKeyAction(pressed: { code: string; repeat: boolean; typing: boolean }, state: { open: boolean; blocked: boolean; unavailable: boolean }): "open" | "close" | null {
  if (state.open && pressed.code === "Escape") return "close";
  if (pressed.code !== "KeyM" || pressed.repeat || pressed.typing) return null;
  if (state.open) return "close";
  return state.blocked || state.unavailable ? null : "open";
}
