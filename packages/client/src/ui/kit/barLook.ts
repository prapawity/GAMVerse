/**
 * Mic, camera and share in the bar. off: nothing goes out. on: my sound or picture goes out. blocked: the browser or the computer refuses.
 * lost: it is switched on, but there is no line, so nobody hears or sees it; switching off works all the same.
 */
export type BarState = "off" | "on" | "blocked" | "lost";
export interface BarLook { readonly look: "quiet" | "live" | "problem"; readonly crossed: boolean; readonly mark: "warn" | "line" | null }

const LOOKS: Readonly<Record<BarState, BarLook>> = {
  off: { look: "quiet", crossed: true, mark: null },
  on: { look: "live", crossed: false, mark: null },
  blocked: { look: "problem", crossed: true, mark: "warn" },
  lost: { look: "problem", crossed: false, mark: "line" },
};
export const barLook = (state: BarState): BarLook => LOOKS[state];

/** "Turn on" while off, "turn off" while on or lost, and the problem while blocked. */
export function barWord(state: BarState, words: { off: string; on: string; blocked: string }): string {
  return state === "lost" ? words.on : words[state];
}
