import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useWords } from "../words/useWords";
import { IconButton } from "../kit/IconButton";
import { Icon, StateIcon } from "../kit";
import { DeviceSelect } from "./DeviceParts";
import { clock, isSameDay } from "./clock";
import { dayEnd, dayStart, roomNow } from "./roomTimes";
import type { Appointment, BookableRoom } from "./frameState";

/** The room can be chosen without paging through the overview. */
export function CompactBookingSelect({ rooms, room, choose }: { rooms: readonly BookableRoom[]; room: BookableRoom; choose(room: BookableRoom): void }) {
  const say = useWords();
  return <div className="f-booking-picker"><DeviceSelect icon="calendar" name={say("places.meeting")} chosen={room.id} choices={rooms.map(one => ({id:one.id,name:one.name}))}
    onChoose={id => { const next=rooms.find(one=>one.id===id); if(next)choose(next); }} /></div>;
}
export function CompactBookingRoom({ room, dayMs, nowMs, onWalk }: { room: BookableRoom; dayMs: number; nowMs: number; onWalk?(): void }) {
  const say = useWords(), today = isSameDay(dayMs, nowMs);
  const state = roomNow(room, today ? Math.max(nowMs, dayStart(dayMs)) : dayStart(dayMs));
  return <section className="f-booking-selected" aria-label={room.name}>
    <span className="f-booking-capacity"><Icon name="people" />{say("rooms.seats", { count: room.seats })}</span>
    <span className="k-state-line"><StateIcon state={state.free ? "free" : "busy"} />{say(state.free ? "rooms.freeUntil" : "rooms.takenUntil", { time: clock(state.untilMs ?? dayEnd(dayMs)) })}</span>
    {onWalk && <IconButton icon="walk" word={say("places.walkTo", { name: room.name })} onPress={onWalk} />}
  </section>;
}

/** Schedules are available without pushing the primary time controls below the fold. */
export function CompactBookingSchedule({ room, dayMs, children }: { room: BookableRoom; dayMs: number; children?: ReactNode }) {
  const say = useWords();
  const reservations = room.taken.filter(span => span.toMs > dayStart(dayMs) && span.fromMs < dayEnd(dayMs)).sort((a, b) => a.fromMs - b.fromMs);
  return <details className="f-booking-schedule">
    <summary><Icon name="calendar" />{say("booking.schedule")}<Icon name="down" /></summary>
    <strong>{room.name}</strong>
    {reservations.length ? <ul>{reservations.map((span, i) => <li key={span.fromMs + "-" + i}>{say("rooms.fromTo", { from: clock(Math.max(dayStart(dayMs), span.fromMs)), to: clock(Math.min(dayEnd(dayMs), span.toMs)) })}</li>)}</ul> : <p>{say("rooms.noBookedTimes")}</p>}
    {children}
  </details>;
}

/** The full room and date stay beside its selector. A short summary leaves the scroll body usable at large letter sizes. */
export function CompactBookingFooter({ room, time, timeIsSpan = true, confirmed = false, children }: { room: string; time: string; timeIsSpan?: boolean; confirmed?: boolean; children: ReactNode }) {
  return <div className={`f-booking-foot${confirmed ? " is-confirmed" : ""}`}><span className="f-booking-summary"><strong>{room}</strong><span className="f-booking-divider" aria-hidden="true">{" · "}</span><span className={timeIsSpan ? "is-time" : undefined}>{time}</span></span>{children}</div>;
}

/** Booking success retains the full room and actual booking day when the fixed footer needs a short line. */
export function CompactBookingConfirmation({ done, day, time }: { done: Appointment; day: string; time: string }) {
  const say = useWords(), card = useRef<HTMLElement>(null);
  useLayoutEffect(() => { revealBookingConfirmation(card.current); }, [done.id]);
  return <section ref={card} className="f-booking-confirmation" data-first-focus role="status" tabIndex={-1}>
    <strong className="f-booked"><Icon name="tick" />{say("rooms.bookedInvite")}</strong>
    <b>{done.title}</b>
    <span>{done.place}</span>
    <span>{day} {time}</span>
  </section>;
}

/** Only the inner panel scrolls. Moving an ancestor would hide the fixed heading and Close button. */
export function revealBookingConfirmation(card: HTMLElement | null): void {
  if (!card) return;
  card.focus({ preventScroll: true });
  const body = card.closest<HTMLElement>(".k-panel-body");
  if (body) body.scrollTop += card.getBoundingClientRect().top - body.getBoundingClientRect().top;
}
