import type { Stance } from "./eyes";

// What is shown when, and which key does what.

export type FirstPersonScene = { firstPerson: boolean; editing: boolean; map2d: boolean; gliding: boolean; atEyes: boolean; stance: Stance; toy: boolean };
export type FirstPersonShows = { backdrop: boolean; roofs: boolean; ownBody: boolean; hands: boolean; toy: boolean; bigNames: boolean };

export function firstPersonShows({ firstPerson, editing, map2d, gliding, atEyes, stance, toy }: FirstPersonScene): FirstPersonShows {
  const inView = firstPerson && !editing && !map2d, there = inView && atEyes, handsFree = stance === "standing" || stance === "sitting";
  return {
    // Sky and hills come first and go last, so the edge of the world is never empty during the glide.
    backdrop: (inView || gliding) && !map2d && !editing,
    // From above one looks into open houses; the roof closes once the eyes are below it.
    roofs: there,
    ownBody: !there,
    hands: there && !gliding && handsFree,
    toy: there && !gliding && handsFree && toy,
    bigNames: inView,
  };
}

export type ViewKey = { code: string; key: string; repeat: boolean; typing: boolean; dialogOpen: boolean; handled: boolean };
export type ViewKeyState = { firstPerson: boolean; toyBoxOpen: boolean; map2d: boolean; editing: boolean; paused: boolean };
export type ViewKeyAction = "toggle-view" | "leave-view" | "toggle-toys" | "close-toys" | null;

/** V changes the view, B opens the toy box, Escape closes the toy box and then leaves the view. Never while somebody types. */
export function viewKeyAction(pressed: ViewKey, state: ViewKeyState): ViewKeyAction {
  if (pressed.repeat || pressed.typing || pressed.handled || state.paused || state.editing) return null;
  if (pressed.code === "KeyV") return state.map2d ? null : "toggle-view";
  if (!state.firstPerson) return null;
  if (pressed.code === "KeyB" || pressed.key.toLowerCase() === "b") return "toggle-toys";
  if (pressed.code !== "Escape") return null;
  // Escape belongs to whatever lies on top.
  return state.toyBoxOpen ? "close-toys" : pressed.dialogOpen ? null : "leave-view";
}

/** The left button turns the view while the hands are empty; with a toy it aims and plays, as before. */
export const leftButtonDoes = (toy: boolean): "turn" | "play" => (toy ? "play" : "turn");

/** The upper part of the picture belongs to the panels of voices and the small map. */
const FREE_BELOW_TOP = 0.32, UNDER_CHIN_M = 0.38;
/** Height of a name over the feet: over the head, or under the chin of somebody so near that the head reaches the panels. `headTop` runs from -1 (lower edge) to 1. */
export const nameHeightM = (overHeadM: number, headTop: number): number => ((1 - headTop) / 2 < FREE_BELOW_TOP ? UNDER_CHIN_M : overHeadM);
