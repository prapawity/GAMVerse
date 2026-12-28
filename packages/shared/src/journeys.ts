import { isMovementSequence } from "./inputDelivery.js";
import { isValidStatusRequestId } from "./availability.js";
import type { Position } from "./index.js";

/** Every step of a journey reaches the person who walks under this name. */
export const JOURNEY_STATUS_EVENT = "auto-move-status";
export const SIT_EVENT = "sit";
export const STAND_EVENT = "stand";
export const RESTROOM_EVENT = "auto-move-to-restroom";
export const SEAT_OFFER_EVENT = "seat-offer";
const MAX_TARGET_SESSION_ID_CHARS = 128;
const MAX_SEAT_ID_CHARS = 200;

export const MOVED_ASIDE_EVENT = "moved-aside";
/** The office moved somebody without being asked, and says why. */
export type MovedAside = { why: "placed" | "shut-in" };

export type JourneyAimKind = "place" | "person" | "room" | "seat" | "desk" | "restroom";
/** Why a journey ended before it arrived. */
export type JourneyReason = "outside" | "locked" | "no-space" | "no-way" | "shut-in" | "in-the-way" | "person-left" | "seat-taken" | "busy";
export type JourneyStatus = {
  status: "started" | "arrived" | "cancelled" | "blocked" | "unreachable";
  aim?: JourneyAimKind;
  /** The person who is visited. */
  name?: string;
  /** Where the walk ends, for the mark on the ground. */
  destination?: Position;
  reason?: JourneyReason;
  /** The one of the press that this answers, so an answer to an older press changes nothing. */
  requestId?: string;
  /** Latest manual input accepted before the office announced this route. Zero means no input yet. */
  lastMoveSeq?: number;
  message?: string;
};
/** A free seat near somebody who stands still, or null when there is none. */
export type SeatOffer = { seatId: string; lie: boolean } | null;

/** All words about journeys. They move into the table with Thai and English later. */
export const JOURNEY_WORDS = {
  searching: "Looking for the way...",
  walking: "Walking there",
  walkingTo: "Walking to {name}",
  arrived: "You are there",
  arrivedAt: "You are with {name}",
  sitting: "You sit down",
  stop: "Stop",
  sit: "Sit here",
  close: "Close",
  lie: "Lie down",
  stand: "Stand up",
  noAnswer: "The office did not answer. Please press again.",
  movedAside: {
    placed: "Something was placed here. We moved you beside it.",
    "shut-in": "There was no way out, so we moved you to open ground.",
  },
  problems: {
    outside: "That place is outside the office.",
    locked: "This room is locked.",
    "no-space": "There is no free place there.",
    "no-way": "There is no free way there.",
    "shut-in": "There is no way out from where you stand.",
    "in-the-way": "Something is in the way, so you stopped here.",
    "person-left": "This person is not in the office any more.",
    "seat-taken": "Somebody else sits there now.",
    busy: "This took too long. Please try again.",
  },
  problemsWithPerson: {
    locked: "{name}'s room is locked. You can send a message instead.",
    "no-space": "There is no free place beside {name}.",
    "no-way": "There is no free way to {name}.",
    "person-left": "{name} is not in the office any more.",
  },
} as const satisfies { problems: Record<JourneyReason, string>; movedAside: Record<MovedAside["why"], string>; problemsWithPerson: Partial<Record<JourneyReason, string>>; [word: string]: string | Record<string, string> };

export const withName = (words: string, name: string) => words.replaceAll("{name}", name);

/** The sentence for a status, or null when there is nothing to say: whoever stops a walk knows it. */
export function journeySentence(status: JourneyStatus): string | null {
  if (status.message) return status.message;
  if (status.status === "cancelled") return null;
  if (status.status === "started") return status.name ? withName(JOURNEY_WORDS.walkingTo, status.name) : JOURNEY_WORDS.walking;
  if (status.status === "arrived") return status.name ? withName(JOURNEY_WORDS.arrivedAt, status.name) : status.aim === "seat" ? JOURNEY_WORDS.sitting : JOURNEY_WORDS.arrived;
  const usual = status.status === "blocked" ? "in-the-way" : "no-way";
  // A newer server may know reasons that this page does not.
  const reason = status.reason && Object.hasOwn(JOURNEY_WORDS.problems, status.reason) ? status.reason : usual;
  const withPerson: Partial<Record<JourneyReason, string>> = JOURNEY_WORDS.problemsWithPerson;
  return status.name && withPerson[reason] ? withName(withPerson[reason], status.name) : JOURNEY_WORDS.problems[reason];
}

const record = (value: unknown): Record<string, unknown> | null => typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
const text = (value: unknown, maxChars: number): value is string => typeof value === "string" && value.length > 0 && value.length <= maxChars;
const requestId = (value: unknown) => value === undefined || isValidStatusRequestId(value);

/** The room selects the nearest accessible restroom from its current map. */
export function isValidRestroomInput(value: unknown): value is { requestId?: string } {
  const input = record(value);
  return input !== null && requestId(input.requestId) && Object.keys(input).every(key => key === "requestId");
}

/** A pressed place. `randomVehicle` comes from older pages and has no meaning any more. */
export function isValidAutoMoveInput(value: unknown): value is { x: number; z: number; randomVehicle?: boolean; doubleClick?: boolean; requestId?: string } {
  const input = record(value);
  return input !== null && typeof input.x === "number" && Number.isFinite(input.x) && typeof input.z === "number" && Number.isFinite(input.z)
    && (input.randomVehicle === undefined || typeof input.randomVehicle === "boolean")
    && (input.doubleClick === undefined || typeof input.doubleClick === "boolean") && requestId(input.requestId);
}

export function isValidTargetPlayerInput(value: unknown): value is { targetSessionId: string; requestId?: string } {
  const input = record(value);
  return input !== null && text(input.targetSessionId, MAX_TARGET_SESSION_ID_CHARS) && requestId(input.requestId);
}

export function isValidSitInput(value: unknown): value is { seatId: string; requestId?: string } {
  const input = record(value);
  return input !== null && text(input.seatId, MAX_SEAT_ID_CHARS) && requestId(input.requestId);
}

const STATUSES: readonly string[] = ["started", "arrived", "cancelled", "blocked", "unreachable"] satisfies JourneyStatus["status"][];
/** For the page: an answer of another version must not break it. */
export function isJourneyStatus(value: unknown): value is JourneyStatus {
  const status = record(value);
  if (!status || typeof status.status !== "string" || !STATUSES.includes(status.status)) return false;
  const destination = status.destination === undefined ? {} : record(status.destination);
  return destination !== null && (status.destination === undefined || Number.isFinite(destination.x) && Number.isFinite(destination.z))
    && (status.lastMoveSeq === undefined || isMovementSequence(status.lastMoveSeq))
    && ["name", "aim", "reason", "requestId", "message"].every(key => status[key] === undefined || typeof status[key] === "string");
}

export function isSeatOffer(value: unknown): value is SeatOffer {
  if (value === null) return true;
  const offer = record(value);
  return offer !== null && text(offer.seatId, MAX_SEAT_ID_CHARS) && typeof offer.lie === "boolean";
}

export function isMovedAside(value: unknown): value is MovedAside {
  const why = record(value)?.why;
  return why === "placed" || why === "shut-in";
}
