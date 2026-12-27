import "./compactBooking.css";
import { MEETING_RESERVATION_MAX_TITLE_CHARS } from "@gammyverse/shared";
import { defaultMeetingTitle } from "../meetings/invitationText";
import { useBookingInvitation } from "./BookingInvitation";
import { compactBookingOrder } from "./roomEntry";
import { CompactBookingConfirmation, CompactBookingFooter, CompactBookingRoom, CompactBookingSelect } from "./CompactBookingPlan";
import { useState, type ReactNode } from "react";
import { useShownSettings } from "../../settings/browserSettings";
import { useWords } from "../words/useWords";
import { Button, Choice, Icon, ListRow, Pages, Panel, Question, StateIcon, StateNote } from "../kit";
import { clock, dayWords, isSameDay, MINUTE_MS, nextDay, startOfDay } from "./clock";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import type { Appointment, BookableRoom, Span } from "./frameState";
import { PlacesPanel, RoomsTabs } from "./PlacesPanel";
import { MyRoom } from "./SmallPanels";
import { useSafePress } from "./frameSteps";
import { chooseStart, DAY_FROM_H, DAY_TO_H, dayEnd, dayStart, keepStart, LENGTHS_MIN, moveStart, nextWorkDay, offersNow, onLine, roomNow, whyNotBook, type Start, type StartAsk } from "./roomTimes";

const MARK_EVERY_H = 2;
const HOURS = Array.from({ length: (DAY_TO_H - DAY_FROM_H) / MARK_EVERY_H + 1 }, (_, at) => DAY_FROM_H + at * MARK_EVERY_H);
/** Where the numbers stand close: the beginning, noon and the end. */
const FEW_HOURS: ReadonlySet<number> = new Set([DAY_FROM_H, 12, DAY_TO_H]);
/** Starts that stand side by side; the rest is reached with "Other time". */
const STARTS_SHOWN = 4;
const share = (part: number) => `${part * 100}%`;

/** A day and a time in words: "Today 11:00 to 12:00". */
function useWhen(): { day(atMs: number): string; span(span: Span): string } {
  const say = useWords();
  const { language } = useShownSettings();
  const nowMs = useFrame((state) => state.nowMs);
  return {
    day: (atMs) => isSameDay(atMs, nowMs) ? say("rooms.today") : dayWords(atMs, language),
    span: ({ fromMs, toMs }) => say("rooms.fromTo", { from: clock(fromMs), to: clock(toMs) }),
  };
}

/** The plan of a day: every room on one line, my time on the chosen one, and the booking itself. */
export function RoomsPanel() {
  const say = useWords();
  const wishes = useWishes();
  const when = useWhen();
  const { language } = useShownSettings();
  const { phone, low } = useRoom();
  const main = useMainPlace();
  const nowMs = useFrame((state) => state.nowMs);
  const booking = useFrame((state) => state.booking);
  const myName = useFrame((state) => state.me.name);
  const places = useFrame((state) => state.places);
  const [mine, setMine] = useState(false);
  const [walking, setWalking] = useState(booking.initialTab === "walk");
  const [roomId, setRoomId] = useState<string | null>(null);
  const [length, setLength] = useState<number>(LENGTHS_MIN[1]);
  const [other, setOther] = useState(false);
  const [otherDay, setOtherDay] = useState(false);
  const [about, setAbout] = useState("");
  const [kept, setKept] = useState<Start | null>(null);
  /** A booking that I have seen; from then on the panel is ready for the next one. */
  const [seen, setSeen] = useState<string | null>(null);

  const { dayMs } = booking;
  const sourceRooms = booking.rooms.state === "ready" ? booking.rooms.items : [];
  const rooms = compactBookingOrder(sourceRooms, places, phone || low) ?? sourceRooms;
  const room = rooms.find((one) => one.id === roomId) ?? rooms[0] ?? null;
  const lengthMs = length * MINUTE_MS;
  const done = booking.done && booking.done.id !== seen ? booking.done : null;
  const ask: StartAsk = { room, dayMs, nowMs, lengthMs, mineNow: booking.busy || done !== null };
  const start = keepStart(kept, ask);
  if (start !== kept) setKept(start);
  const span: Span | null = start.fromMs === null ? null : { fromMs: start.fromMs, toMs: start.fromMs + lengthMs };
  const safely = useSafePress(`${room?.id} ${start.fromMs} ${lengthMs}`);

  const today = isSameDay(dayMs, nowMs);
  const workDay = nextWorkDay(nowMs);
  const narrow = phone || low;
  const anew = () => { if (done) { setSeen(done.id); setKept(null); setAbout(""); setOther(false); } };
  const seeDay = (next: number) => { setKept(null); setOther(false); wishes.seeDay(startOfDay(next)); };
  const chooseRoom = (next: BookableRoom) => { setRoomId(next.id); wishes.markRoom(next.id); };
  const startAt = (fromMs: number) => setKept(chooseStart(start, ask, fromMs));
  const close = () => { wishes.markRoom(null); wishes.open(null); };
  const defaultTitle = defaultMeetingTitle(myName, language);
  const book = () => safely(() => { if (span && room) wishes.book({ ...span, room: room.id, about: about.trim() || defaultTitle, people: 1 }); });

  const tabs = <RoomsTabs places={walking} onChoose={setWalking} />;
  if (walking) return <PlacesPanel tabs={tabs} onClose={close} />;
  if (mine) return <MyBookings onBack={() => setMine(false)} onClose={close} />;
  const myBookings = <Button wide={phone} icon="clock" word={say("rooms.mine")} onPress={() => { anew(); setMine(true); }} />;
  if (done) return <Booked key={done.id} done={done} onClose={close} onAnother={anew} myBookings={myBookings} />;

  const why = whyNotBook(room, span);
  const offers = offersNow(start, ask).slice(0, STARTS_SHOWN);
  const moved = start.moved && !why && <span className="f-moved" role="status"><Icon name="warn" />{say(start.moved.why === "taken" ? "rooms.wasTaken" : "rooms.wasPassed", { time: clock(start.moved.fromMs) })}</span>;
  const button = <Button wide={narrow} kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say("rooms.bookThis")} busy={booking.busy} stopped={why !== null} onPress={book} />;
  const chosenTime = span && !why ? `${when.day(dayMs)} ${when.span(span)}` : why ? say(why) : "";
  const walkThere = room && <Button wide={narrow} icon="walk" word={say("rooms.walkThere")} onPress={() => wishes.goToRoom(room.id)} />;
  const foot = room && (narrow
    ? <CompactBookingFooter room={room.name} time={span && !why ? `${when.day(dayMs)} ${clock(span.fromMs)}–${clock(span.toMs)}` : chosenTime} timeIsSpan={false}>{button}</CompactBookingFooter>
    : <><span className="f-booking-summary"><strong>{room.name}</strong><br />{chosenTime}{moved}</span>{walkThere}{button}</>);

  return <Panel width="wide" staysOpen title={say("rooms.title")} beside={phone ? undefined : myBookings} onClose={close} foot={foot}>
    {tabs}
    <div className={narrow ? "f-booking-plan f-compact-booking" : "f-booking-plan"}>
      <Choice<string> name={say("rooms.anotherDay")} value={otherDay ? "other" : today ? "today" : isSameDay(dayMs, workDay) ? "next" : "other"}
        onChoose={(value) => { setOtherDay(value === "other"); seeDay(value === "today" ? nowMs : value === "next" ? workDay : nextDay(workDay)); }}
        answers={[
          { value: "today", word: narrow ? say("rooms.today") : `${say("rooms.today")} ${dayWords(nowMs, language, "short")}` },
          { value: "next", word: dayWords(workDay, language, "short") },
          { value: "other", word: say("rooms.anotherDay") },
        ]} />
      {(otherDay || !(today || isSameDay(dayMs, workDay))) && <div className="f-stepper">
        <Button icon="left" word={say("rooms.dayBefore")} stopped={today} onPress={() => seeDay(nextDay(dayMs, -1))} />
        <strong role="status">{dayWords(dayMs, language)}</strong>
        <Button icon="right" word={say("rooms.dayAfter")} onPress={() => seeDay(nextDay(dayMs))} />
      </div>}
      {booking.rooms.state !== "ready" ? <StateNote state={booking.rooms.state} onTryAgain={() => wishes.seeDay(dayMs)} />
        : !room ? <StateNote state="empty" title={say("rooms.none")} text={say("rooms.noneHelp")} />
        : <>
          <CompactBookingSelect rooms={rooms} room={room} choose={chooseRoom} />
          {narrow && moved}
          {why === "rooms.chooseTime" && <p className="k-problem" role="alert"><Icon name="warn" />{say(why)} {offers.length ? say("rooms.freeStarts") : say("rooms.noFreeStarts")}</p>}
          {booking.problem && <p className="k-problem" role="alert"><Icon name="warn" />{booking.problem}</p>}
          {other && span && <div className="f-line"><span>{say("rooms.start")}</span>
            <div className="f-stepper">
              <Button icon="left" word={say(narrow ? "rooms.earlierShort" : "rooms.earlier")} onPress={() => startAt(moveStart(span.fromMs, -1, dayMs, nowMs, lengthMs))} />
              <strong role="status">{clock(span.fromMs)}</strong>
              <Button icon="right" word={say(narrow ? "rooms.laterShort" : "rooms.later")} onPress={() => startAt(moveStart(span.fromMs, 1, dayMs, nowMs, lengthMs))} />
            </div>
          </div>}
          {span && (!other || why) && offers.length > 0 && <div className="f-line f-starts"><span>{say("rooms.start")}</span>
            <Choice<number> name={say("rooms.start")} value={span.fromMs} onChoose={(value) => { setOther(value === 0); if (value) startAt(value); }}
              answers={[...offers.map((at) => ({ value: at, word: clock(at) })), ...(other ? [] : [{ value: 0, word: say("rooms.otherTime") }])]} />
          </div>}
          <div className="f-line"><span>{say("rooms.length")}</span>
            <Choice<number> name={say("rooms.length")} value={length} onChoose={setLength}
              answers={LENGTHS_MIN.map((minutes) => ({ value: minutes, word: minutes < 60 ? say("rooms.minutes", { count: minutes }) : say("rooms.hours", { count: minutes / 60 }) }))} />
          </div>
          <label className="f-line"><span>{say("rooms.about")}</span>
            <span className="k-field"><input value={about} placeholder={defaultTitle} maxLength={MEETING_RESERVATION_MAX_TITLE_CHARS} onChange={(event) => setAbout(event.target.value)} /></span>
          </label>
          {phone && myBookings}
          {narrow && <CompactBookingRoom room={room} dayMs={dayMs} nowMs={nowMs} chosenTime={chosenTime} />}
          {narrow && walkThere}
          {!phone && <>
            <div className="f-hours" aria-hidden="true">{HOURS.map((hour, at) => (!narrow || FEW_HOURS.has(hour)) && <span key={hour} style={{ left: share(at / (HOURS.length - 1)) }}>{String(hour).padStart(2, "0")}:00</span>)}</div>
            {rooms.map((one) => <RoomLine key={one.id} room={one} dayMs={dayMs} nowMs={nowMs} mine={one === room ? span : null} onPress={() => chooseRoom(one)} />)}
            <div className="f-key" aria-hidden="true"><span><i />{say("rooms.free")}</span><span className="is-taken"><i />{say("rooms.taken")}</span><span className="is-mine"><i />{say("rooms.yourTime")}</span></div>
          </>}
        </>}
      <MyRoom />
    </div>
  </Panel>;
}

function Booked({ done, onClose, onAnother, myBookings }: { done: Appointment; onClose(): void; onAnother(): void; myBookings: ReactNode }) {
  const say = useWords(), when = useWhen(), { phone, low } = useRoom();
  const { button, notice } = useBookingInvitation(done);
  const day = when.day(done.fromMs), time = when.span(done);
  const foot = phone || low
    ? <CompactBookingFooter confirmed room={done.place} time={`${day} ${clock(done.fromMs)}–${clock(done.toMs)}`} timeIsSpan={false}>{button}</CompactBookingFooter>
    : button;
  return <Panel width="wide" staysOpen title={say("rooms.title")} onClose={onClose} foot={foot}>
    <CompactBookingConfirmation done={done} day={day} time={time} />
    {notice}
    <div className="f-booking-tools">
      {myBookings}
      <Button icon="calendar" word={say("rooms.bookAnother")} onPress={onAnother} />
    </div>
  </Panel>;
}

function RoomLine({ room, dayMs, nowMs, mine, onPress }: { room: BookableRoom; dayMs: number; nowMs: number; mine: Span | null; onPress(): void }) {
  const say = useWords();
  const today = isSameDay(dayMs, nowMs);
  const now = roomNow(room, today ? Math.max(nowMs, dayStart(dayMs)) : dayStart(dayMs));
  const until = clock(now.untilMs ?? dayEnd(dayMs));
  const box = ({ fromMs, toMs }: Span) => ({ left: share(onLine(fromMs, dayMs)), width: share(onLine(toMs, dayMs) - onLine(fromMs, dayMs)) });
  const taken = room.taken.filter((span) => span.toMs > dayStart(dayMs) && span.fromMs < dayEnd(dayMs));
  return <button type="button" className={`k-row f-room${mine ? " is-chosen" : ""}`} aria-pressed={mine !== null} onClick={onPress}>
    <span className="f-room-head">
      <strong>{room.name}</strong>
      <span>{say("rooms.seats", { count: room.seats })}</span>
      <span className="k-state-line"><StateIcon state={now.free ? "free" : "busy"} />{say(now.free ? "rooms.freeUntil" : "rooms.takenUntil", { time: until })}</span>
    </span>
    <span className="f-track" aria-hidden="true">
      {taken.map((span) => <i key={span.fromMs} style={box(span)} />)}
      {HOURS.slice(1, -1).map((hour, at) => <u key={hour} style={{ left: share((at + 1) / (HOURS.length - 1)) }} />)}
      {mine && <b style={box(mine)} />}
      {today && <s style={{ left: share(onLine(nowMs, dayMs)) }} />}
    </span>
  </button>;
}

function MyBookings({ onBack, onClose }: { onBack(): void; onClose(): void }) {
  const say = useWords();
  const wishes = useWishes();
  const when = useWhen();
  const mine = useFrame((state) => state.booking.mine);
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const at = mine.findIndex((entry) => entry.id === open);
  const entry = mine[at];
  const press = (id: string) => { setAsking(false); setOpen(open === id ? null : id); };
  const question = asking && entry && <Question question={say("rooms.giveBackQuestion", { name: entry.place, day: when.day(entry.fromMs), time: clock(entry.fromMs) })} text={say("rooms.giveBackHelp")}
    stay={say("rooms.keepIt")} go={say("rooms.giveBack")} danger onStay={() => setAsking(false)} onGo={() => { setAsking(false); wishes.giveBack(entry.id); }} />;
  return <Panel width="wide" title={say("rooms.mine")} before={<Button icon="back" word={say("back")} onPress={onBack} />} foot={question} onClose={onClose}>
    {mine.length === 0 ? <StateNote state="empty" title={say("rooms.noBookings")} />
      : <Pages keep={entry ? { id: entry.id, at } : null}>{mine.map((one) => <ListRow key={one.id} opens name={one.title} sub={`${when.day(one.fromMs)} ${when.span(one)} · ${one.place}`} chosen={one === entry} onPress={() => press(one.id)}>
        {one.mine && <SavedInvitation booking={one} />}
        <div className="f-booking-tools">
          <Button icon="walk" word={say("rooms.walkThere")} onPress={() => wishes.goToRoom(one.room)} />
          <Button icon="calendar" word={say("rooms.calendar")} onPress={() => wishes.addToCalendar(one.id)} />
          <Button kind="danger" icon="trash" word={say("rooms.giveBack")} onPress={() => setAsking(true)} />
        </div>
      </ListRow>)}</Pages>}
  </Panel>;
}

function SavedInvitation({ booking }: { booking: Appointment }) {
  const { button, notice } = useBookingInvitation(booking);
  return <>{button}{notice}</>;
}
