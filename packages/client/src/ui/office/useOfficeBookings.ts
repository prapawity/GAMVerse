import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BOOKING_NOTICES_EVENT, type RoomLayoutZone } from "@gammyverse/shared";
import type { Said } from "../frame/said";
import { bookAgain, bookRoom, giveBackRoom } from "../meetings/meetingBookings";
import { BookingNotices } from "../meetings/bookingNotices";
import { buildMeetingCalendarEvent, meetingCalendarFilename } from "../meetings/meetingCalendarEvent";
import { createMeetingRoomUrl } from "../meetings/meetingRoute";
import { withShownName } from "../places/shownZones";
import type { ChatTransport } from "../social/chatTypes";
import { appointmentOf, type Reservation, type Reservations } from "./bookings";

/** Bookings of others are asked for again after this time (ms), and whenever the plan of the rooms is opened. */
const LOAD_AGAIN_MS = 5 * 60_000;
interface Options { endpoint: string; office: { id: string; name: string }; username: string; /** With the names that people read. */ zones: readonly RoomLayoutZone[]; /** null while there is no line. */ room: ChatTransport | null; /** The plan of the rooms is open. */ looking: boolean; tell(text: Said, more?: { problem?: boolean; undo?: ["undoGiveBack", string] }): void }

export function useOfficeBookings({ endpoint, office, username, zones, room, looking, tell }: Options) {
  const url = `${endpoint}/offices/${office.id}/meeting-reservations`;
  const [stored, setReservations] = useState<Reservations>({ state: "loading" }), [busy, setBusy] = useState(false), [bookedId, setBookedId] = useState<string | null>(null);
  const given = useRef(new Map<string, Reservation>()), asked = useRef(0);

  const reservations = useMemo<Reservations>(() => stored.state === "ready" ? { state: "ready", items: stored.items.map((entry) => withShownName(entry, zones)) } : stored, [stored, zones]);
  const saved = reservations.state === "ready" && reservations.items.find((entry) => entry.id === bookedId);
  const done = saved ? appointmentOf(saved, username) : null;
  useEffect(() => { if (!looking) setBookedId(null); }, [looking, bookedId]);

  const load = useCallback(async (): Promise<readonly Reservation[] | null> => {
    const question = ++asked.current;
    const answer = await fetch(url, { credentials: "include", cache: "no-store" }).then((response) => response.ok ? response.json() : null).catch(() => null) as { reservations?: Reservation[] } | null;
    if (question !== asked.current) return null;
    // What was known before stays; only somebody who knows nothing is told that it failed.
    setReservations((now) => answer ? { state: "ready", items: answer.reservations ?? [] } : now.state === "ready" ? now : { state: "failed" });
    return answer?.reservations ?? null;
  }, [url]);
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), LOAD_AGAIN_MS); return () => window.clearInterval(timer); }, [load, room, looking]);

  const notices = useMemo(() => new BookingNotices(`${endpoint}/offices/${office.id}/booking-notices`), [endpoint, office.id, username]);
  const news = useSyncExternalStore(notices.subscribe, notices.read);
  useEffect(() => {
    if (!room) return;
    void notices.load();
    return room.onMessage(BOOKING_NOTICES_EVENT, () => { void notices.load(); void load(); });
  }, [room, notices, load]);

  const book = async (booking: { room: string; about: string; people: number; fromMs: number; toMs: number }) => {
    if (busy) return;
    setBusy(true);
    const result = await bookRoom(url, { zoneId: booking.room, title: booking.about, attendeeCount: booking.people, startsAt: new Date(booking.fromMs).toISOString(), endsAt: new Date(booking.toMs).toISOString() });
    if ("reservation" in result) {
      const { reservation } = result;
      setReservations((now) => ({ state: "ready", items: [...(now.state === "ready" ? now.items.filter((one) => one.id !== reservation.id) : []), reservation] }));
      setBookedId(reservation.id);
      void load();
    } else {
      // Keep the form busy until fresh availability can replace a rejected time.
      await load();
      tell(result.text, { problem: true });
    }
    setBusy(false);
  };
  const giveBack = async (id: string) => {
    const entry = reservations.state === "ready" ? reservations.items.find((one) => one.id === id) : undefined;
    if (!entry) return;
    const problem = await giveBackRoom(`${url}/${id}`);
    await load();
    if (problem) { tell(problem.text, { problem: true }); return; }
    given.current.set(id, entry);
    tell(["done.givenBack", { name: entry.zoneName }], { undo: ["undoGiveBack", id] });
  };
  const undoGiveBack = async (id: string) => {
    const problem = await bookAgain(`${url}/${id}`), entry = given.current.get(id);
    await load();
    if (problem) tell(problem.text, { problem: true, ...(problem.retry ? { undo: ["undoGiveBack", id] as ["undoGiveBack", string] } : {}) });
    else if (entry) tell(["done.booked", { name: entry.zoneName }]);
  };
  const addToCalendar = (id: string) => {
    const entry = reservations.state === "ready" ? reservations.items.find((one) => one.id === id) : undefined;
    if (!entry) return;
    const file = URL.createObjectURL(new Blob([buildMeetingCalendarEvent(entry, office.name, new Date(), createMeetingRoomUrl(window.location.origin, office.id, entry.zoneId))], { type: "text/calendar;charset=utf-8" })), link = document.createElement("a");
    link.href = file;
    link.download = meetingCalendarFilename(entry.title);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(file), 0);
  };
  return { reservations, busy, done, news, load, book, giveBack, undoGiveBack, addToCalendar, closeNews: notices.close };
}
export type OfficeBookings = ReturnType<typeof useOfficeBookings>;
