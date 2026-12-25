import { isKeyChord } from "./keyChord";

const TEXT_INPUT_TYPES = new Set(["text", "search", "url", "tel", "email", "password"]);
type Target = { closest?: (selector: string) => unknown; tagName?: string; type?: string } | null;

function isTextEntry(target: Target) {
  return Boolean(target?.closest?.("textarea, [contenteditable='true']")) || target?.tagName === "INPUT" && TEXT_INPUT_TYPES.has(target.type ?? "");
}

/**
 * Space is for jumping. It never presses a focused button, neither when it goes down nor when it comes up. With Ctrl, Cmd
 * or Alt it belongs to the computer (Ctrl and Space changes the language on many Macs) and nobody jumps.
 * `jump` decides whether the person can jump now; it gets the element that had the focus.
 */
export function registerJumpKey(windowTarget: Pick<Window, "addEventListener" | "removeEventListener">, jump: (focused: Element | null) => void): () => void {
  const keyDown = (event: KeyboardEvent) => {
    if (event.code !== "Space" || isKeyChord(event) || isTextEntry(event.target as Target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) jump(typeof (event.target as Target)?.closest === "function" ? event.target as Element : null);
  };
  const keyUp = (event: KeyboardEvent) => {
    if (event.code !== "Space" || isTextEntry(event.target as Target)) return;
    // Browsers press a focused button when Space comes up, also when it went down together with Ctrl.
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  windowTarget.addEventListener("keydown", keyDown, true);
  windowTarget.addEventListener("keyup", keyUp, true);
  return () => { windowTarget.removeEventListener("keydown", keyDown, true); windowTarget.removeEventListener("keyup", keyUp, true); };
}
