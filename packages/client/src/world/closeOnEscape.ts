import { useEffect } from "react";

type EscapeEvent = Pick<KeyboardEvent, "key" | "defaultPrevented" | "preventDefault">;

/** Escape closes an open menu and is used up by that, so that nothing behind the menu answers the same key. */
export function closeOnEscape(event: EscapeEvent, close: () => void): boolean {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  event.preventDefault();
  close();
  return true;
}

/** For menus that are no dialogs: listens only while the menu is open. */
export function useCloseOnEscape(open: boolean, close: () => void): void {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => { closeOnEscape(event, close); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, close]);
}
