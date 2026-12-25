import { useEffect } from "react";
import { handleWorkspacePanelEscape } from "./useWorkspacePanelFocus";

/** The button of the drawer in the lobby and in an office. */
const DRAWER_BUTTONS = ".right-character-tab, .office-account-button";

/** The account drawer behaves like a dialog for the keyboard: the focus goes in, Escape closes it, the focus goes back to its button. */
export function useDrawerFocus(open: boolean, mounted: boolean, drawerId: string, close: () => void): void {
  const ready = open && mounted;
  useEffect(() => {
    if (!ready) return;
    const frame = window.requestAnimationFrame(() => document.getElementById(drawerId)?.querySelector<HTMLElement>("a[href], button:not(:disabled)")?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      // A dialog above the drawer closes first.
      if (event.target instanceof Element && event.target.closest("dialog")) return;
      handleWorkspacePanelEscape(event, close, () => document.querySelector<HTMLElement>(DRAWER_BUTTONS)?.focus());
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { window.cancelAnimationFrame(frame); document.removeEventListener("keydown", onKeyDown); };
  }, [ready, drawerId, close]);
}
