import { MEETING_RESERVATION_MAX_AHEAD_MS, MEETING_RESERVATION_MAX_TITLE_CHARS } from "@gammyverse/shared";
import { useId, useState, type ReactNode } from "react";
import { Choice, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { useShownSettings } from "../../settings/browserSettings";
import { clock, dayWords, isSameDay } from "./clock";
import { bookingDateValue, bookingDayFromValue, bookingStartSlots, LENGTHS_MIN, nextWorkDay, type StartAsk } from "./roomTimes";

/** Date shortcuts retain an explicit calendar field for every other day. */
export function BookingDate({ dayMs, nowMs, choose }: { dayMs: number; nowMs: number; choose(dayMs: number): void }) {
  const say = useWords(), { language } = useShownSettings(), [custom, setCustom] = useState(false);
  const workDay = nextWorkDay(nowMs), today = isSameDay(dayMs, nowMs), next = isSameDay(dayMs, workDay);
  return <div className="f-booking-date">
    <Choice<string> look="short" nameShown name={say("booking.date")} value={custom || !today && !next ? "other" : today ? "today" : "next"}
      onChoose={value => { setCustom(value === "other"); if (value !== "other") choose(value === "today" ? nowMs : workDay); }}
      answers={[{ value: "today", word: say("rooms.today") }, { value: "next", word: dayWords(workDay, language, "short") }, { value: "other", word: say("booking.chooseDate"), icon: "calendar" }]} />
    {(custom || !today && !next) && <label className="f-booking-calendar"><span className="k-heard-only">{say("booking.date")}</span><span className="k-field"><Icon name="calendar" /><input type="date" lang={language} aria-label={say("booking.date")} min={bookingDateValue(nowMs)} max={bookingDateValue(nowMs + MEETING_RESERVATION_MAX_AHEAD_MS)} value={bookingDateValue(dayMs)} onChange={event => { const day = bookingDayFromValue(event.target.value, nowMs); if (day !== null) choose(day); }} /></span></label>}
  </div>;
}

/** Native time and duration controls keep every supported slot available to keyboard and touch users. */
export function BookingTimeFields({ ask, fromMs, length, chooseStart, chooseLength, error, invalid }: {
  ask: StartAsk; fromMs: number | null; length: number; chooseStart(fromMs: number): void; chooseLength(length: number): void; error?: ReactNode; invalid: boolean;
}) {
  const say = useWords(), errorId = useId(), slots = bookingStartSlots(ask, fromMs);
  const alternative = invalid ? slots.find(slot => slot.available)?.fromMs : undefined;
  return <div className="f-booking-time-fields">
    <div className="f-booking-time-row">
      <label className="f-booking-field"><span>{say("rooms.start")}</span><span className="k-field"><select aria-invalid={invalid || undefined} aria-describedby={error ? errorId : undefined} value={fromMs ?? ""} onChange={event => chooseStart(Number(event.target.value))}>
        {fromMs === null && <option value="" disabled>{say("booking.noStart")}</option>}
        {slots.map(slot => <option key={slot.fromMs} value={slot.fromMs} disabled={!slot.available}>{clock(slot.fromMs)}{!slot.available ? " · " + say("booking.unavailable") : ""}</option>)}
      </select><Icon name="down" /></span></label>
      <label className="f-booking-field"><span>{say("rooms.length")}</span><span className="k-field"><select value={length} onChange={event => chooseLength(Number(event.target.value))}>
        {LENGTHS_MIN.map(minutes => <option key={minutes} value={minutes}>{minutes < 60 ? say("rooms.minutes", { count: minutes }) : say("rooms.hours", { count: minutes / 60 })}</option>)}
      </select><Icon name="down" /></span></label>
    </div>
    {error && <div id={errorId} className="f-booking-validation">{error}</div>}
    {alternative !== undefined && <button type="button" className="k-btn is-quiet f-booking-next" onClick={() => chooseStart(alternative)}>{say("booking.nextAvailable", { time: clock(alternative) })}</button>}
  </div>;
}

/** Optional blank topics use the generated title; invalid non-empty topics receive field-local feedback. */
export function BookingTopicField({ value, placeholder, invalid, change }: { value: string; placeholder: string; invalid: boolean; change(value: string): void }) {
  const say = useWords(), errorId = useId();
  return <div className="f-booking-topic">
    <label className="f-booking-field"><span>{say("booking.topicOptional")}</span><span className="k-field"><input value={value} placeholder={placeholder} maxLength={MEETING_RESERVATION_MAX_TITLE_CHARS} aria-invalid={invalid || undefined} aria-describedby={invalid ? errorId : undefined} onChange={event => change(event.target.value)} /></span></label>
    {invalid && <p id={errorId} className="k-problem" role="alert">{say("booking.topicTooShort")}</p>}
  </div>;
}
