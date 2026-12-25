import { isKeyChord } from "../../world/keyChord";

const REACTION_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6"];

/** What a key on the map means for the people around: a quick reaction (its number), the thing beside me, or nothing. */
export function socialKey(event: Pick<KeyboardEvent, "code" | "repeat" | "ctrlKey" | "metaKey" | "altKey">): { reaction: number } | "use" | null {
  // Cmd and a number changes the tab of the browser, Ctrl or Cmd and X cuts.
  if (event.repeat || isKeyChord(event)) return null;
  const reaction = REACTION_KEYS.indexOf(event.code);
  if (reaction >= 0) return { reaction };
  return event.code === "KeyX" ? "use" : null;
}
