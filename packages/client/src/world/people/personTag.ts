import type { UserStatus } from "@gammyverse/shared";
import { personSettings } from "../../settings/browserSettings";

/** Words over the map, for example a note: dark ink on paper in a wooden frame. The letters of names have the same size. */
export const NAME_TAG = { paper: "#fff3d6", ownPaper: "#ffcf4d", ink: "#23110a", frame: "#4a2510", fontPx: 16, eyeLevelFontPx: 20, paddingPx: 9, frameWidthPx: 2, radiusPx: 6 } as const;
export type TagColours = { readonly paper: string; readonly ink: string; readonly frame: string };
/** Names have the colours of the dark frame around the map, the same in 2D and 3D. My own is turned round, so that I find myself at once. */
export const PERSON_TAG: { readonly others: TagColours; readonly own: TagColours; readonly radiusPx: number } = {
  others: { paper: "#0f1b33", ink: "#ffffff", frame: "#ffffff" }, own: { paper: "#ffffff", ink: "#0f1b33", frame: "#0f1b33" }, radiusPx: 13,
};

export type PersonBadge = { icon: string; colour: string };
/** Names on the map grow with the size of the letters that the person has chosen. Asked in every frame, so a new size works at once. */
export const nameScale = (): number => personSettings.shown().letters / 100;

const FREE: PersonBadge = { icon: "✓", colour: "#1f7a45" };
/** A colour alone says nothing, so every state has its own sign. */
const STATUS_BADGES: Record<UserStatus, PersonBadge> = {
  available: FREE,
  away: { icon: "…", colour: "#66605c" },
  "do-not-disturb": { icon: "–", colour: "#b3261e" },
  "in-meeting": { icon: "▣", colour: "#6a3fb5" },
  "back-soon": { icon: "↩", colour: "#0f6f8a" },
  toilet: { icon: "🚻", colour: "#0f6f8a" },
  lunch: { icon: "♨", colour: "#a85a00" },
  "coffee-break": { icon: "☕", colour: "#7a4a25" },
};
const SPEAKING: PersonBadge = { icon: "♪", colour: "#1f7a45" }, HAND: PersonBadge = { icon: "✋", colour: "#a85a00" };

/** The one thing to know about somebody right now: a raised hand, then talking, then their status. */
export function personBadge({ status, speaking = false, handRaised = false }: { status?: string; speaking?: boolean; handRaised?: boolean }): PersonBadge | null {
  if (handRaised) return HAND;
  return speaking ? SPEAKING : STATUS_BADGES[(status ?? "available") as UserStatus] ?? null;
}
/** Where a name finds no room, its sign stands alone; that somebody is simply free is no reason for one. */
export const standsAlone = (badge: PersonBadge | null): boolean => badge !== null && badge !== FREE;
