import type { Appointment, BookableRoom, Listed } from "../frame";
import { isSameDay } from "../frame/clock";

export type Reservation = { readonly id: string; readonly zoneId: string; readonly zoneName: string; readonly title: string; readonly attendeeCount: number; readonly createdBy: string; readonly createdByName?: string; readonly startsAt: string; readonly endsAt: string };
export type Reservations = Listed<Reservation>;

export const appointmentOf = (entry: Reservation, me: string): Appointment => ({ id: entry.id, room: entry.zoneId, title: entry.title, place: entry.zoneName, fromMs: Date.parse(entry.startsAt), toMs: Date.parse(entry.endsAt), ...(entry.attendeeCount > 1 ? { people: entry.attendeeCount } : {}), mine: entry.createdBy === me });
const listed = <T, U>(list: Listed<T>, make: (items: readonly T[]) => readonly U[]): Listed<U> => list.state === "ready" ? { state: "ready", items: make(list.items) } : list;
const byTime = (a: Appointment, b: Appointment) => a.fromMs - b.fromMs;

/** One person is the usual number that nobody has chosen, so it is not said. Only my own bookings: the office does not know who else is invited. */
export const appointmentsToday = (reservations: Reservations, me: string, nowMs: number): Listed<Appointment> =>
  listed(reservations, (items) => items.map((entry) => appointmentOf(entry, me)).filter((entry) => entry.mine && isSameDay(entry.fromMs, nowMs)).sort(byTime));
export function roomsOf(reservations: Reservations, zones: readonly { readonly id: string; readonly name: string; readonly kind: string }[], seats: Readonly<Record<string, number>>): Listed<BookableRoom> {
  return listed(reservations, (items) => zones.filter((zone) => zone.kind === "meeting").map((zone) => ({
    id: zone.id, name: zone.name, seats: seats[zone.id] ?? 0,
    taken: items.filter((entry) => entry.zoneId === zone.id).map((entry) => ({ fromMs: Date.parse(entry.startsAt), toMs: Date.parse(entry.endsAt) })).sort((a, b) => a.fromMs - b.fromMs),
  })));
}

/** The meeting that is booked for a room now. */
export const meetingNow = (reservations: Reservations, room: string | null, nowMs: number): { readonly title: string; readonly toMs: number } | null => {
  if (reservations.state !== "ready" || room === null) return null;
  const entry = reservations.items.find((one) => one.zoneId === room && Date.parse(one.startsAt) <= nowMs && Date.parse(one.endsAt) > nowMs);
  return entry ? { title: entry.title, toMs: Date.parse(entry.endsAt) } : null;
};

/** Whoever runs the office may give back every booking, so theirs names who booked it. */
export function bookingsToManage(reservations: Reservations, me: string, nowMs: number, all: boolean): readonly Appointment[] {
  if (reservations.state !== "ready") return [];
  return reservations.items.map((entry) => { const own = appointmentOf(entry, me); return own.mine ? own : { ...own, title: `${own.title} · ${entry.createdByName ?? entry.createdBy}` }; })
    .filter((entry) => (all || entry.mine) && entry.toMs > nowMs).sort((a, b) => Number(b.mine) - Number(a.mine) || byTime(a, b));
}
