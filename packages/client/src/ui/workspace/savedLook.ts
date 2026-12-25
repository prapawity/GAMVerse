export const SAVED_LOOK_WORDS = {
  character: "Saved. Your colleagues see your new character.",
  companion: "Saved. Your colleagues see your new companion.",
  noCompanion: "Saved. You walk without a companion.",
  both: "Saved. Your colleagues see your new look.",
};
type Look = { character: string | null; companion: string };

/** What to say when the dialog closes. A companion counts from the press on it, so also a dialog that is closed without the button has saved it. */
export function savedLookText(before: Look, after: Look): string | null {
  const character = before.character !== after.character, companion = before.companion !== after.companion;
  if (character && companion) return SAVED_LOOK_WORDS.both;
  if (companion) return after.companion ? SAVED_LOOK_WORDS.companion : SAVED_LOOK_WORDS.noCompanion;
  return character ? SAVED_LOOK_WORDS.character : null;
}
