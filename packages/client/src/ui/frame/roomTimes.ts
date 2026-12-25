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
