import type { Stance } from "./eyes";

// What is shown when, and which key does what.

export type FirstPersonScene = {
  firstPerson: boolean; editing: boolean; map2d: boolean;
  /** How much of the glide between the views is done; null when there is none. */
  glide: number | null;
  /** The camera is in the own head or right beside it. */
  inHead: boolean; stance: Stance; toy: boolean;
  /** Far away land is in the picture of the map view, because its camera is low. */
  horizon: boolean;
};
export type FirstPersonShows = {
  backdrop: boolean; /** 0 leaves the houses open, 1 closes them. */ roofs: number; ownBody: boolean; hands: boolean; toy: boolean; bigNames: boolean;
  /** Names behind walls are left out. */ wallsHideNames: boolean;
};
/** Roofs close in the last part of the way to the eyes and open in the first part of the way back. */
const ROOFS_SHARE = 0.3;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function firstPersonShows({ firstPerson, editing, map2d, glide, inHead, stance, toy, horizon }: FirstPersonScene): FirstPersonShows {
  const outside = !map2d && !editing, inView = firstPerson && outside, gliding = glide !== null, there = inView && !gliding, handsFree = stance === "standing" || stance === "sitting";
  const roofs = inView ? (gliding ? clamp01((glide - (1 - ROOFS_SHARE)) / ROOFS_SHARE) : 1) : outside && gliding ? clamp01(1 - glide / ROOFS_SHARE) : 0;
  return {
    // Sky and hills are one world with the map view: they are there whenever one could see them.
    backdrop: outside && (inView || gliding || horizon), roofs,
    // On the way in and on the way out the camera goes through the own head.
    ownBody: !((inView || (outside && gliding)) && inHead) && !there,
    hands: there && handsFree, toy: there && handsFree && toy, bigNames: inView, wallsHideNames: inView,
  };
}

/** The upper edge of the picture of the map view looks this far down at most when far land is still in it. */
const HORIZON_MARGIN_RAD = -0.21;
export const seesHorizon = (lookDownRad: number, fovDeg: number): boolean => (fovDeg * Math.PI) / 360 - lookDownRad > HORIZON_MARGIN_RAD;

const HANDS_UP_LIMIT_RAD = (20 * Math.PI) / 180, HANDS_DOWN_LIMIT_RAD = (-35 * Math.PI) / 180, HANDS_TABLE_LIMIT_RAD = (45 * Math.PI) / 180;
/** Resting hands belong to the body and the table, not to the picture: they are gone when one looks up, down or away from the table. */
export function handsInSight({ pitchRad, fromTableRad, gesturing }: { pitchRad: number; /** How far one looks away from the table; null while standing. */ fromTableRad: number | null; gesturing: boolean }): boolean {
  if (gesturing) return true;
  return pitchRad <= HANDS_UP_LIMIT_RAD && pitchRad >= HANDS_DOWN_LIMIT_RAD && (fromTableRad === null || Math.abs(fromTableRad) <= HANDS_TABLE_LIMIT_RAD);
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
