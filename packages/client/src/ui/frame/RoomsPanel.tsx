import { useState } from "react";
import { useShownSettings } from "../../settings/browserSettings";
import { useWords } from "../words/useWords";
import { Button, Choice, Icon, ListRow, Pages, Panel, StateIcon, StateNote } from "../kit";
import { clock, dayWords, isSameDay, MINUTE_MS, nextDay, startOfDay } from "./clock";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import type { Appointment, BookableRoom, Span } from "./frameState";
import { DAY_FROM_H, DAY_TO_H, dayEnd, dayStart, firstStart, goodStarts, isFree, LENGTHS_MIN, moveStart, nextWorkDay, onLine, roomNow } from "./roomTimes";

const MARK_EVERY_H = 2, HOURS = Array.from({ length: (DAY_TO_H - DAY_FROM_H) / MARK_EVERY_H + 1 }, (_, at) => DAY_FROM_H + at * MARK_EVERY_H);
/** Longest title of a booking, letters. */
const ABOUT_MOST = 96;
const share = (part: number) => `${part * 100}%`;

/** The plan of a day: every room on one line, my time on the chosen one, and the booking itself. */
export function RoomsPanel() {
  const say = useWords(), wishes = useWishes(), { language } = useShownSettings(), { phone, low } = useRoom(), nowMs = useFrame((state) => state.nowMs), booking = useFrame((state) => state.booking), myName = useFrame((state) => state.me.name), main = useMainPlace();
  const [mine, setMine] = useState(false), [roomId, setRoomId] = useState<string | null>(null), [length, setLength] = useState<number>(LENGTHS_MIN[1]), [asked, setAsked] = useState<number | null>(null), [other, setOther] = useState(false), [otherDay, setOtherDay] = useState(false), [about, setAbout] = useState("");
  const { dayMs } = booking, rooms = booking.rooms.state === "ready" ? booking.rooms.items : [], room = rooms.find((one) => one.id === roomId) ?? rooms[0] ?? null, lengthMs = length * MINUTE_MS;
  const starts = goodStarts(room, dayMs, nowMs, lengthMs), start = asked !== null && isSameDay(asked, dayMs) ? asked : starts[1] ?? starts[0] ?? firstStart(dayMs, nowMs), span: Span | null = start === null ? null : { fromMs: start, toMs: start + lengthMs };
  const today = isSameDay(dayMs, nowMs), workDay = nextWorkDay(nowMs), seeDay = (next: number) => { setAsked(null); setOther(false); wishes.seeDay(startOfDay(next)); };
  const choose = (next: BookableRoom) => { setRoomId(next.id); wishes.markRoom(next.id); };
  const close = () => { wishes.markRoom(null); wishes.open(null); };
  const why = !room ? say("rooms.chooseRoom") : !span ? say("rooms.over") : !isFree(room, span) ? say("rooms.chooseTime") : undefined;
  const dayName = today ? say("rooms.today") : dayWords(dayMs, language);
  if (mine) return <MyBookings onBack={() => setMine(false)} onClose={close} />;
  const myBookings = <Button wide={phone} icon="clock" word={say("rooms.mine")} onPress={() => setMine(true)} />;
  return <Panel width="wide" staysOpen title={say("rooms.title")} beside={phone ? undefined : myBookings} onClose={close} foot={room && <>
    <span><strong>{room.name}</strong><br />{span && !why ? `${dayName} ${say("rooms.fromTo", { from: clock(span.fromMs), to: clock(span.toMs) })}` : why}</span>
    <Button kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say("rooms.bookThis")} busy={booking.busy} stopped={Boolean(why)} onPress={() => { if (span) wishes.book({ ...span, room: room.id, about: about.trim() || myName, people: 1 }); }} />
  </>}>
    <Choice<string> look={phone ? "short" : "answers"} name={say("rooms.anotherDay")} value={otherDay ? "other" : today ? "today" : isSameDay(dayMs, workDay) ? "next" : "other"} onChoose={(value) => { setOtherDay(value === "other"); seeDay(value === "today" ? nowMs : value === "next" ? workDay : nextDay(workDay)); }}
      answers={[{ value: "today", word: phone ? say("rooms.today") : `${say("rooms.today")} ${dayWords(nowMs, language, "short")}` }, { value: "next", word: dayWords(workDay, language, "short") }, { value: "other", word: say("rooms.anotherDay") }]} />
    {(otherDay || !(today || isSameDay(dayMs, workDay))) && <div className="f-stepper"><Button icon="left" word={say("rooms.dayBefore")} stopped={today} onPress={() => seeDay(nextDay(dayMs, -1))} /><strong role="status">{dayWords(dayMs, language)}</strong><Button icon="right" word={say("rooms.dayAfter")} onPress={() => seeDay(nextDay(dayMs))} /></div>}
    {booking.rooms.state !== "ready" ? <StateNote state={booking.rooms.state} onTryAgain={() => wishes.seeDay(dayMs)} /> : rooms.length === 0 ? <StateNote state="empty" title={say("rooms.none")} text={say("rooms.noneHelp")} /> : <Pages count="pages">
      <div className="f-hours" aria-hidden="true">{HOURS.map((hour, at) => <span key={hour} className={low || phone ? at % 2 ? "is-between" : "" : ""} style={{ left: share(at / (HOURS.length - 1)) }}>{String(hour).padStart(2, "0")}:00</span>)}</div>
      {rooms.map((one) => <RoomLine key={one.id} room={one} dayMs={dayMs} nowMs={nowMs} mine={one === room ? span : null} onPress={() => choose(one)} />)}
      <div className="f-key" aria-hidden="true"><span><i />{say("rooms.free")}</span><span className="is-taken"><i />{say("rooms.taken")}</span><span className="is-mine"><i />{say("rooms.yourTime")}</span></div>
      <div className="f-form">
        <div className="f-line"><span>{say("rooms.start")}</span>{other && span ? <div className="f-stepper"><Button icon="left" word={say("rooms.earlier")} onPress={() => setAsked(moveStart(span.fromMs, -1, dayMs, nowMs, lengthMs))} /><strong role="status">{clock(span.fromMs)}</strong><Button icon="right" word={say("rooms.later")} onPress={() => setAsked(moveStart(span.fromMs, 1, dayMs, nowMs, lengthMs))} /></div>
          : <Choice<number> look={phone || low ? "short" : "answers"} name={say("rooms.start")} value={span?.fromMs ?? 0} onChoose={(value) => { if (value === 0) setOther(true); else setAsked(value); }} answers={[...new Set([...starts, ...(span && !starts.includes(span.fromMs) ? [span.fromMs] : [])])].sort((a, b) => a - b).slice(0, 4).map((at) => ({ value: at, word: clock(at) })).concat({ value: 0, word: say("rooms.otherTime") })} />}</div>
        <div className="f-line"><span>{say("rooms.length")}</span><Choice<number> look={phone || low ? "short" : "answers"} name={say("rooms.length")} value={length} onChoose={setLength} answers={LENGTHS_MIN.map((minutes) => ({ value: minutes, word: minutes < 60 ? say("rooms.minutes", { count: minutes }) : say("rooms.hours", { count: minutes / 60 }) }))} /></div>
        <label className="f-line"><span>{say("rooms.about")}</span><span className="k-field"><input value={about} placeholder={say("rooms.about.hint")} maxLength={ABOUT_MOST} onChange={(event) => setAbout(event.target.value)} /></span></label>
        {booking.problem && <p className="k-problem" role="alert"><Icon name="warn" />{booking.problem}</p>}
      </div>
      {phone && myBookings}
    </Pages>}
  </Panel>;
}

function RoomLine({ room, dayMs, nowMs, mine, onPress }: { room: BookableRoom; dayMs: number; nowMs: number; mine: Span | null; onPress(): void }) {
  const say = useWords(), today = isSameDay(dayMs, nowMs), now = roomNow(room, today ? Math.max(nowMs, dayStart(dayMs)) : dayStart(dayMs)), until = clock(now.untilMs ?? dayEnd(dayMs));
  const box = ({ fromMs, toMs }: Span) => ({ left: share(onLine(fromMs, dayMs)), width: share(onLine(toMs, dayMs) - onLine(fromMs, dayMs)) });
  const taken = room.taken.filter((span) => span.toMs > dayStart(dayMs) && span.fromMs < dayEnd(dayMs));
  return <button type="button" className={`k-row f-room${mine ? " is-chosen" : ""}`} aria-pressed={mine !== null} onClick={onPress}>
    <span className="f-room-head"><strong>{room.name}</strong><span>{say("rooms.seats", { count: room.seats })}</span><span className="k-state-line"><StateIcon state={now.free ? "free" : "busy"} />{say(now.free ? "rooms.freeUntil" : "rooms.takenUntil", { time: until })}</span></span>
    <span className="f-track" aria-hidden="true">{taken.map((span) => <i key={span.fromMs} style={box(span)} />)}{HOURS.slice(1, -1).map((hour, at) => <u key={hour} style={{ left: share((at + 1) / (HOURS.length - 1)) }} />)}{mine && <b style={box(mine)} />}{today && <s style={{ left: share(onLine(nowMs, dayMs)) }} />}</span>
  </button>;
}

function MyBookings({ onBack, onClose }: { onBack(): void; onClose(): void }) {
  const say = useWords(), wishes = useWishes(), { language } = useShownSettings(), mine = useFrame((state) => state.booking.mine), nowMs = useFrame((state) => state.nowMs), [open, setOpen] = useState<string | null>(null);
  const when = (entry: Appointment) => `${isSameDay(entry.fromMs, nowMs) ? say("rooms.today") : dayWords(entry.fromMs, language)} ${say("rooms.fromTo", { from: clock(entry.fromMs), to: clock(entry.toMs) })}`;
  return <Panel width="wide" title={say("rooms.mine")} before={<Button icon="back" word={say("back")} onPress={onBack} />} onClose={onClose}>
    {mine.length === 0 ? <StateNote state="empty" title={say("rooms.noBookings")} /> : <Pages>{mine.map((entry) => <ListRow key={entry.id} name={entry.title} sub={`${when(entry)} · ${entry.place}`} chosen={open === entry.id} onPress={() => setOpen(open === entry.id ? null : entry.id)}>
      {open === entry.id && <div className="f-two"><Button icon="walk" word={say("rooms.walkThere")} onPress={() => wishes.goToRoom(entry.room)} /><Button icon="calendar" word={say("rooms.calendar")} onPress={() => wishes.addToCalendar(entry.id)} /><Button icon="trash" word={say("rooms.giveBack")} onPress={() => wishes.giveBack(entry.id)} /></div>}
    </ListRow>)}</Pages>}
  </Panel>;
}
