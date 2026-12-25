import { useEffect, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { focusDrawerButton } from "./drawerFocus";

type EscapeEvent = Pick<ReactKeyboardEvent, "key" | "defaultPrevented" | "preventDefault" | "stopPropagation">;
export function handleDrawerEscape(event: EscapeEvent, close: () => void, restoreFocus: () => void): void {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  event.preventDefault();
  event.stopPropagation();
  close();
  restoreFocus();
}

/** The account drawer behaves like a dialog for the keyboard: the focus goes in, Escape closes it, the focus goes back to its button. */
export function useDrawerFocus(open: boolean, mounted: boolean, drawerId: string, close: () => void): void {
  const ready = open && mounted;
  useEffect(() => {
    if (!ready) return;
    const frame = window.requestAnimationFrame(() => document.getElementById(drawerId)?.querySelector<HTMLElement>("a[href], button:not(:disabled)")?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      // A dialog above the drawer closes first.
      if (event.target instanceof Element && event.target.closest("dialog")) return;
      handleDrawerEscape(event, close, () => focusDrawerButton(document));
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { window.cancelAnimationFrame(frame); document.removeEventListener("keydown", onKeyDown); };
  }, [ready, drawerId, close]);
}
