import type { ActivityKind } from "@gammyverse/shared";
import { fenSquares } from "../../world/activities/activityBoard";

export const isRacketSport = (kind: ActivityKind | null | undefined) =>
  kind === "tennis" || kind === "badminton" || kind === "pingpong";

export function canChoosePromotion(
  fen: string | undefined,
  moves: readonly { from: string; to: string }[],
  square: string | null,
): boolean {
  if (!fen || !square) return false;
  const index = (8 - Number(square[1])) * 8 + square.charCodeAt(0) - 97;
  const piece = fenSquares(fen)[index];
  return (
    (piece === "p" || piece === "P") &&
    moves.some((move) => move.from === square && (move.to[1] === "1" || move.to[1] === "8"))
  );
}
/** A game can claim a key only while the world has focus. */
export function activityKeyAction(
  code: string,
  active: ActivityKind | undefined,
  nearby: boolean,
  worldFocused: boolean,
  repeated = false,
  ownsBall = false,
): "interact" | "charge" | "block" | "pass" | "hit" | "smash" | "shoot" | "reserve" | null {
  if (!worldFocused) return null;
  if (active === "football" && (code === "Space" || code === "KeyF")) {
    if (repeated || !ownsBall) return "reserve";
    return code === "Space" ? "shoot" : "pass";
  }
  if (repeated) return null;
  if (code === "KeyE" && (active || nearby)) return "interact";
  if (isRacketSport(active) && code === "Space") return "hit";
  if (isRacketSport(active) && code === "KeyF") return "smash";
  if (active === "basketball" && code === "Space") return ownsBall ? "charge" : "block";
  if (active === "basketball" && ownsBall && code === "KeyF") return "pass";
  return null;
}

export const activityWorldFocused = (event: KeyboardEvent) =>
  !event.ctrlKey &&
  !event.altKey &&
  !event.metaKey &&
  event.target instanceof HTMLElement &&
  (!!event.target.closest(".world-canvas") ||
    (event.target === document.body && !document.querySelector("[role=dialog],[role=menu],.calm-dialog"))) &&
  !event.target.closest("input,textarea,select,button,[contenteditable=true]");
