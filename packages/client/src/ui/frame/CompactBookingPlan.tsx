import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useWords } from "../words/useWords";
import { Icon, Pages, StateIcon } from "../kit";
import { DeviceSelect } from "./DeviceParts";
import { clock, isSameDay } from "./clock";
import { dayEnd, dayStart, roomNow } from "./roomTimes";
import type { Appointment, BookableRoom } from "./frameState";

/** Narrow paired offices edit one room in the panel's scroll body. Wide and older offices retain their overview pages. */
export function BookingPlanBody({ compact, children }: { compact: boolean; children: ReactNode }) {
  return compact ? <div className="f-compact-booking">{children}</div> : <Pages count="pages">{children}</Pages>;
}

/** The native picker stays ahead of the date controls so it is reachable as soon as the panel opens. */
export function CompactBookingSelect({ rooms, room, choose }: { rooms: readonly BookableRoom[]; room: BookableRoom; choose(room: BookableRoom): void }) {
  const say = useWords();
  return <div className="f-booking-picker"><DeviceSelect icon="calendar" name={say("places.meeting")} chosen={room.id} choices={rooms.map(one => ({id:one.id,name:one.name}))}
    onChoose={id => { const next=rooms.find(one=>one.id===id); if(next)choose(next); }} /></div>;
}
export function CompactBookingRoom({ room, dayMs, nowMs, chosenTime, notice }: { room: BookableRoom; dayMs: number; nowMs: number; chosenTime?: string; notice?: ReactNode }) {
  const say = useWords(), today = isSameDay(dayMs, nowMs);
  const state = roomNow(room, today ? Math.max(nowMs, dayStart(dayMs)) : dayStart(dayMs));
  const reservations = room.taken.filter(span => span.toMs > dayStart(dayMs) && span.fromMs < dayEnd(dayMs)).sort((a,b) => a.fromMs-b.fromMs);
  return <>
    <section className="f-booking-selected" aria-label={room.name}>
      <strong>{room.name}</strong>
      {chosenTime && <span>{chosenTime}</span>}
      {notice}
      <span>{say("rooms.seats", {count:room.seats})}</span>
      <span className="k-state-line"><StateIcon state={state.free ? "free" : "busy"} />{say(state.free ? "rooms.freeUntil" : "rooms.takenUntil", {time:clock(state.untilMs??dayEnd(dayMs))})}</span>
      <details>
        <summary>{say("rooms.bookedTimes")}</summary>
        {reservations.length ? <ul>{reservations.map((span,i) => <li key={`${span.fromMs}-${i}`}>{say("rooms.fromTo", {from:clock(Math.max(dayStart(dayMs),span.fromMs)),to:clock(Math.min(dayEnd(dayMs),span.toMs))})}</li>)}</ul> : <p>{say("rooms.noBookedTimes")}</p>}
      </details>
    </section>
  </>;
}

/** The full room and date stay beside its selector. A short summary leaves the scroll body usable at large letter sizes. */
export function CompactBookingFooter({ room, time, timeIsSpan = true, confirmed = false, children }: { room: string; time: string; timeIsSpan?: boolean; confirmed?: boolean; children: ReactNode }) {
  return <div className={`f-booking-foot${confirmed ? " is-confirmed" : ""}`}><span className="f-booking-summary"><strong>{room}</strong><span className="f-booking-divider" aria-hidden="true">{" · "}</span><span className={timeIsSpan ? "is-time" : undefined}>{time}</span></span>{children}</div>;
}

/** Booking success retains the full room and actual booking day when the fixed footer needs a short line. */
export function CompactBookingConfirmation({ done, day, time }: { done: Appointment; day: string; time: string }) {
  const say = useWords(), card = useRef<HTMLElement>(null);
  useLayoutEffect(() => { revealBookingConfirmation(card.current); }, [done.id]);
  return <section ref={card} className="f-booking-confirmation" role="status" tabIndex={-1}>
    <strong><Icon name="tick" />{say("rooms.booked")}</strong>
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
