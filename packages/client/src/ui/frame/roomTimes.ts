import { isMeetingReservationTime, MEETING_RESERVATION_MAX_AHEAD_MS } from "@gammyverse/shared";
import { HOUR_MS, isSameDay, MINUTE_MS, nextDay, startOfDay } from "./clock";
import type { BookableRoom, Span } from "./frameState";

/** Hours of the day that a line of the plan shows. */
export const DAY_FROM_H = 8, DAY_TO_H = 18;
export const STEP_MIN = 15;
export const LENGTHS_MIN = [30, 60, 120] as const;
const STEP_MS = STEP_MIN * MINUTE_MS;

export const dayStart = (dayMs: number): number => startOfDay(dayMs) + DAY_FROM_H * HOUR_MS;
export const dayEnd = (dayMs: number): number => startOfDay(dayMs) + DAY_TO_H * HOUR_MS;
/** Where a time stands on the line of the day, 0 to 1. */
export const onLine = (atMs: number, dayMs: number): number => Math.min(1, Math.max(0, (atMs - dayStart(dayMs)) / (dayEnd(dayMs) - dayStart(dayMs))));

const meet = (a: Span, b: Span) => a.fromMs < b.toMs && b.fromMs < a.toMs;
export const isFree = (room: BookableRoom, span: Span): boolean => !room.taken.some((taken) => meet(taken, span));

/** Free or taken at this moment, and until when. Bookings without a pause between them count as one. */
export function roomNow(room: BookableRoom, atMs: number): { readonly free: boolean; readonly untilMs: number | null } {
  const taken = [...room.taken].sort((a, b) => a.fromMs - b.fromMs), running = taken.find((span) => span.fromMs <= atMs && atMs < span.toMs);
  if (!running) return { free: true, untilMs: taken.find((span) => span.fromMs > atMs)?.fromMs ?? null };
  let untilMs = running.toMs;
  for (const span of taken) if (span.fromMs <= untilMs && span.toMs > untilMs) untilMs = span.toMs;
  return { free: false, untilMs };
}

/** The first quarter of an hour that can be booked on this day; null when the day is over. */
export function firstStart(dayMs: number, nowMs: number): number | null {
  const from = Math.max(dayStart(dayMs), isSameDay(dayMs, nowMs) ? Math.ceil(nowMs / STEP_MS) * STEP_MS : 0);
  return from + STEP_MS <= dayEnd(dayMs) && startOfDay(dayMs) >= startOfDay(nowMs) ? from : null;
}

/** Up to three starts that suit this room and length, soon first and never too close to each other. */
export function goodStarts(room: BookableRoom | null, dayMs: number, nowMs: number, lengthMs: number, count = 3): readonly number[] {
  const first = firstStart(dayMs, nowMs), found: number[] = [];
  if (first === null) return found;
  for (let at = first; at + lengthMs <= dayEnd(dayMs) && found.length < count; at += STEP_MS) {
    const suits = !room || isFree(room, { fromMs: at, toMs: at + lengthMs }), last = found.at(-1), onTheHalf = new Date(at).getMinutes() % 30 === 0;
    if (suits && (last === undefined || (onTheHalf && at > last))) found.push(at);
  }
  return found;
}

/** The next or the previous start that is still in the day. */
export function moveStart(startMs: number, by: 1 | -1, dayMs: number, nowMs: number, lengthMs: number): number {
  const first = firstStart(dayMs, nowMs) ?? dayStart(dayMs);
  return Math.min(Math.max(startMs + by * STEP_MS, first), Math.max(first, dayEnd(dayMs) - lengthMs));
}

/** The next day on which people work here. */
export function nextWorkDay(nowMs: number): number {
  let day = nextDay(nowMs);
  while ([0, 6].includes(new Date(day).getDay())) day = nextDay(day);
  return day;
}

/** The start that stands in the panel. It stays until it is chosen anew, has passed, or somebody else has taken it. */
export interface Start {
  /** The day, room and length it was made for. */ readonly of: string;
  /** null: nothing can be booked on this day any more. */ readonly fromMs: number | null;
  /** Chosen by the person, not proposed. */ readonly chosen: boolean;
  readonly moved: { readonly why: "passed" | "taken"; readonly fromMs: number } | null;
  /** The times that are offered as buttons. They do not slide along with the clock. */ readonly offers: readonly number[];
}
export interface StartAsk {
  readonly room: BookableRoom | null; readonly dayMs: number; readonly nowMs: number; readonly lengthMs: number;
  /** My own booking is on its way or has just been made, so its time is taken by me. */ readonly mineNow: boolean;
}
const askedFor = ({ room, dayMs, lengthMs }: StartAsk) => `${startOfDay(dayMs)} ${room?.id ?? ""} ${lengthMs}`;

function propose(ask: StartAsk, moved: Start["moved"] = null): Start {
  const starts = goodStarts(ask.room, ask.dayMs, ask.nowMs, ask.lengthMs);
  // At first a start with a little time before it; instead of a lost one the very next that is free.
  return { of: askedFor(ask), fromMs: (moved ? null : starts[1]) ?? starts[0] ?? firstStart(ask.dayMs, ask.nowMs), chosen: false, moved, offers: starts };
}
const lostStart = ({ fromMs }: Start, { room, lengthMs }: StartAsk) =>
  fromMs !== null && room !== null && !isFree(room, { fromMs, toMs: fromMs + lengthMs });

export function chooseStart(kept: Start, ask: StartAsk, fromMs: number): Start {
  const of = askedFor(ask), offers = kept.of === of && !lostStart(kept, ask) ? kept.offers : propose(ask).offers;
  return { of, fromMs, chosen: true, moved: null, offers };
}
/** Keep stable buttons while typing. If the chosen time is taken, refill them from the refreshed plan. */
export function offersNow(start: Start, ask: StartAsk): readonly number[] {
  const { offers, fromMs } = start, { room, dayMs, nowMs, lengthMs } = ask;
  if (lostStart(start, ask)) return goodStarts(room, dayMs, nowMs, lengthMs);
  const first = firstStart(dayMs, nowMs), open = offers.filter((at) => first !== null && at >= first && (!room || isFree(room, { fromMs: at, toMs: at + lengthMs })));
  return [...new Set(fromMs === null ? open : [...open, fromMs])].sort((a, b) => a - b);
}

/** The very same object while nothing has to change, however often the clock goes on. */
export function keepStart(kept: Start | null, ask: StartAsk): Start {
  const { room, dayMs, nowMs, lengthMs } = ask;
  if (kept && ask.mineNow) return kept;
  if (kept?.of !== askedFor(ask)) return kept?.chosen && kept.fromMs !== null && isSameDay(kept.fromMs, dayMs) ? chooseStart(kept, ask, kept.fromMs) : propose(ask);
  const first = firstStart(dayMs, nowMs), { fromMs } = kept;
  if (fromMs === null) return first === null ? kept : propose(ask);
  if (first === null || fromMs < first) return propose(ask, { why: "passed", fromMs });
  // What the person has chosen stays where it is; the panel says that it is taken.
  if (kept.chosen || !room || isFree(room, { fromMs, toMs: fromMs + lengthMs })) return kept;
  const next = propose(ask, { why: "taken", fromMs });
  return next.fromMs === fromMs ? kept : next;
}

/** Why this room cannot be booked now; null when it can. */
export function whyNotBook(room: BookableRoom | null, span: Span | null, nowMs?: number): "rooms.chooseRoom" | "rooms.over" | "rooms.chooseTime" | "rooms.outsideHours" | "booking.invalidTime" | null {
  if (!room) return "rooms.chooseRoom";
  if (!span) return "rooms.over";
  if (!Number.isFinite(span.fromMs) || !Number.isFinite(span.toMs) || span.fromMs >= span.toMs || span.fromMs < dayStart(span.fromMs) || span.toMs > dayEnd(span.fromMs)) return "rooms.outsideHours";
  if (nowMs !== undefined && !isMeetingReservationTime(span.fromMs, span.toMs, nowMs)) return "booking.invalidTime";
  return isFree(room, span) ? null : "rooms.chooseTime";
}

/** Native date fields use local calendar dates, avoiding UTC midnight shifts. */
export function bookingDateValue(dayMs: number): string {
  const day = new Date(dayMs), two = (part: number) => String(part).padStart(2, "0");
  return day.getFullYear() + "-" + two(day.getMonth() + 1) + "-" + two(day.getDate());
}
export function bookingDayFromValue(value: string, nowMs: number): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number), at = new Date(year!, month! - 1, day!).getTime();
  return Number.isFinite(at) && bookingDateValue(at) === value && at >= startOfDay(nowMs) && at <= startOfDay(nowMs + MEETING_RESERVATION_MAX_AHEAD_MS) ? at : null;
}
/** Every supported quarter-hour stays discoverable. Occupied or invalid current choices remain visible, never silently replaced. */
export function bookingStartSlots(ask: StartAsk, currentMs: number | null): readonly { fromMs: number; available: boolean }[] {
  const { room, dayMs, nowMs, lengthMs } = ask, first = firstStart(dayMs, nowMs), times: number[] = [];
  if (first !== null) for (let at = first; at + lengthMs <= dayEnd(dayMs); at += STEP_MS) times.push(at);
  if (currentMs !== null && Number.isFinite(currentMs) && !times.includes(currentMs)) times.push(currentMs);
  return times.sort((a, b) => a - b).map(fromMs => ({ fromMs, available: first !== null && fromMs >= first && fromMs + lengthMs <= dayEnd(dayMs) && whyNotBook(room, { fromMs, toMs: fromMs + lengthMs }, nowMs) === null }));
}
