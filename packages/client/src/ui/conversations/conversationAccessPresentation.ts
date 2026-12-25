import { PRIVATE_ADMISSION_TTL_MS, PRIVATE_KNOCK_TTL_MS, type PrivateKnockState, type PrivateTransportState, type PrivateZoneAccessSnapshot } from "@gammyverse/shared";
import type { Said } from "../frame/said";

const MILLISECONDS_PER_SECOND = 1_000;
const MILLISECONDS_PER_MINUTE = 60_000;
export const DOOR_POLICY: Said = ["door.policy", { seconds: PRIVATE_KNOCK_TTL_MS / MILLISECONDS_PER_SECOND, minutes: PRIVATE_ADMISSION_TTL_MS / MILLISECONDS_PER_MINUTE }];
export const KNOCK_STATE: Record<PrivateKnockState, Said> = {
  pending: ["door.waiting"], admitted: ["door.admitted"], declined: ["door.declined"], cancelled: ["door.cancelled"], expired: ["door.expired"], unavailable: ["door.unavailable"], revoked: ["door.revoked"],
};
/** Never more than the whole time, also when the clock here is behind. */
export function remainingAccessTime(expiresAtMs: number, nowMs: number, kind: "knock" | "guest"): Said {
  const remainingMs = Math.max(0, Math.min(kind === "knock" ? PRIVATE_KNOCK_TTL_MS : PRIVATE_ADMISSION_TTL_MS, expiresAtMs - nowMs));
  return remainingMs >= MILLISECONDS_PER_MINUTE ? ["door.minutesLeft", { count: Math.ceil(remainingMs / MILLISECONDS_PER_MINUTE) }] : ["door.secondsLeft", { count: Math.ceil(remainingMs / MILLISECONDS_PER_SECOND) }];
}
/** An unavailable sound promises no return by itself. */
export function admittedTransportNotice(access: PrivateZoneAccessSnapshot["access"], transportState: PrivateTransportState): Said | null {
  if (access !== "admitted" || transportState === "ready") return null;
  return [transportState === "rotating" ? "door.soundRenews" : "door.soundGone"];
}
