import type { UserStatus } from "@gammyverse/shared";

/** The sign with somebody's name, the same in the 2D and the 3D view: dark ink on paper in a wooden frame. */
export const NAME_TAG = { paper: "#fff3d6", ownPaper: "#ffcf4d", ink: "#23110a", frame: "#4a2510", fontPx: 16, eyeLevelFontPx: 20, paddingPx: 9, frameWidthPx: 2, radiusPx: 6 } as const;

export type PersonBadge = { icon: string; colour: string };
/** A colour alone says nothing, so every state has its own sign. Somebody who is simply there needs none. */
const STATUS_BADGES: Record<UserStatus, PersonBadge | null> = {
  available: null,
  away: { icon: "…", colour: "#66605c" },
  "do-not-disturb": { icon: "–", colour: "#b3261e" },
  "in-meeting": { icon: "▣", colour: "#6a3fb5" },
  toilet: { icon: "WC", colour: "#0f6f8a" },
  lunch: { icon: "♨", colour: "#a85a00" },
  "coffee-break": { icon: "☕", colour: "#7a4a25" },
};
const SPEAKING: PersonBadge = { icon: "♪", colour: "#1f7a45" }, HAND: PersonBadge = { icon: "✋", colour: "#a85a00" };

/** The one thing to know about somebody right now: a raised hand, then talking, then their status. */
export function personBadge({ status, speaking = false, handRaised = false }: { status?: string; speaking?: boolean; handRaised?: boolean }): PersonBadge | null {
  if (handRaised) return HAND;
  return speaking ? SPEAKING : STATUS_BADGES[(status ?? "available") as UserStatus] ?? null;
}
