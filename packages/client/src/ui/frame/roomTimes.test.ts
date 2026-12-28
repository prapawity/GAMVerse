import { MEETING_RESERVATION_MAX_AHEAD_MS } from "@gammyverse/shared";
import assert from "node:assert/strict";
import test from "node:test";
import { clock, dayWords, daysBetween, HOUR_MS, minutesUntil, MINUTE_MS, nextDay } from "./clock";
import { bookingDateValue, bookingDayFromValue, bookingStartSlots, chooseStart, dayEnd, firstStart, goodStarts, isFree, keepStart, moveStart, offersNow, onLine, roomNow, whyNotBook, type StartAsk } from "./roomTimes";

const at = (hour: number, minute = 0, day = 25) => new Date(2026, 11, day, hour, minute).getTime(), DAY = at(0);
const room = { id: "one", name: "Room 1", seats: 8, taken: [{ fromMs: at(9, 30), toMs: at(10, 30) }, { fromMs: at(13), toMs: at(14, 30) }, { fromMs: at(14, 30), toMs: at(15) }] };
const times = (starts: readonly number[]) => starts.map(clock);

test("free or taken now, and until when", () => {
  assert.deepEqual(roomNow(room, at(10, 40)), { free: true, untilMs: at(13) });
  assert.deepEqual(roomNow(room, at(9, 30)), { free: false, untilMs: at(10, 30) });
  assert.deepEqual(roomNow(room, at(10, 30)), { free: true, untilMs: at(13) }, "the end does not belong to the booking");
  assert.deepEqual(roomNow(room, at(13, 5)), { free: false, untilMs: at(15) }, "two bookings without a pause are one");
  assert.deepEqual(roomNow(room, at(16)), { free: true, untilMs: null });
});

test("bookings may touch each other but not meet", () => {
  assert.equal(isFree(room, { fromMs: at(10, 30), toMs: at(13) }), true);
  assert.equal(isFree(room, { fromMs: at(10, 30), toMs: at(13, 15) }), false);
  assert.equal(isFree(room, { fromMs: at(8), toMs: at(18) }), false);
});

test("the starts that are offered are free, soon and in the day", () => {
  assert.deepEqual(times(goodStarts(room, DAY, at(10, 40), HOUR_MS)), ["10:45", "11:00", "11:30"]);
  assert.deepEqual(times(goodStarts(room, DAY, at(12, 40), HOUR_MS)), ["15:00", "15:30", "16:00"]);
  assert.deepEqual(times(goodStarts(room, DAY, at(16, 50), HOUR_MS)), ["17:00"]);
  assert.deepEqual(times(goodStarts(room, DAY, at(19), HOUR_MS)), []);
  assert.deepEqual(times(goodStarts(room, at(0, 0, 26), at(19), HOUR_MS)), ["08:00", "08:30", "09:00"]);
  assert.equal(firstStart(at(0, 0, 24), at(10)), null, "yesterday cannot be booked");
});

test("another time stays between now and the end of the day", () => {
  assert.equal(clock(moveStart(at(11), 1, DAY, at(10, 40), HOUR_MS)), "11:15");
  assert.equal(clock(moveStart(at(10, 45), -1, DAY, at(10, 40), HOUR_MS)), "10:45");
  assert.equal(moveStart(at(17), 1, DAY, at(10), HOUR_MS), dayEnd(DAY) - HOUR_MS);
});

test("times on the line of the day, and days in words", () => {
  assert.deepEqual([onLine(at(8), DAY), onLine(at(13), DAY), onLine(at(20), DAY)], [0, .5, 1]);
  assert.equal(minutesUntil(at(9, 30), at(9, 5)), 25);
  assert.equal(minutesUntil(at(9, 30), at(9, 5) + 30_000), 25);
  assert.equal(minutesUntil(at(9), at(9)), 0);
  assert.equal(dayWords(DAY, "th"), "ศุกร์ 25 ธ.ค.");
  assert.equal(dayWords(DAY, "en"), "Fri 25 Dec");
  assert.equal(dayWords(DAY, "th", "short"), "ศุกร์ 25");
  assert.equal(daysBetween(at(23), nextDay(DAY)), 1);
  assert.equal(nextDay(DAY), DAY + 24 * 60 * MINUTE_MS);
});

const ask = (part: Partial<StartAsk> = {}): StartAsk => ({ room, dayMs: DAY, nowMs: at(10, 40), lengthMs: HOUR_MS, mineNow: false, ...part });
const taken = (hour: number) => ({ ...room, taken: [...room.taken, { fromMs: at(hour), toMs: at(hour + 1) }] });

test("the proposed time stays while the clock goes on, and so do the offered times", () => {
  const first = keepStart(null, ask());
  assert.equal(clock(first.fromMs!), "11:00");
  assert.equal(keepStart(first, ask({ nowMs: at(10, 46) })), first, "typing the subject for six minutes changes nothing");
  assert.deepEqual(times(offersNow(first, ask({ nowMs: at(10, 46) }))), ["11:00", "11:30"], "only the one that has passed is gone");
  const late = keepStart(first, ask({ nowMs: at(11, 1) }));
  assert.deepEqual([late.moved, clock(late.fromMs!)], [{ why: "passed", fromMs: at(11) }, "11:15"]);
  assert.equal(keepStart(late, ask({ nowMs: at(11, 1) })), late);
});

test("my own booking does not move the time, somebody else's does and says so", () => {
  const first = keepStart(null, ask());
  assert.equal(keepStart(first, ask({ room: taken(11), mineNow: true })), first);
  const moved = keepStart(first, ask({ room: taken(11) }));
  assert.deepEqual([moved.moved, clock(moved.fromMs!)], [{ why: "taken", fromMs: at(11) }, "12:00"]);
  const mine = chooseStart(first, ask(), at(11));
  assert.equal(keepStart(mine, ask({ room: taken(11) })), mine, "what I chose stays, and cannot be booked");
  assert.equal(whyNotBook(taken(11), { fromMs: at(11), toMs: at(12) }), "rooms.chooseTime");
});

test("another day, room or length asks anew, but a chosen time is kept", () => {
  const first = keepStart(null, ask()), mine = chooseStart(first, ask(), at(12));
  assert.equal(clock(keepStart(first, ask({ lengthMs: 3 * HOUR_MS })).fromMs!), "15:00");
  assert.deepEqual([keepStart(mine, ask({ lengthMs: HOUR_MS / 2 })).fromMs, keepStart(mine, ask({ lengthMs: HOUR_MS / 2 })).chosen], [at(12), true]);
  assert.equal(clock(keepStart(mine, ask({ dayMs: at(0, 0, 28) })).fromMs!), "08:30");
  const over = keepStart(first, ask({ nowMs: at(19) }));
  assert.equal(over.fromMs, null);
  assert.equal(keepStart(over, ask({ nowMs: at(19) })), over);
});

test("why a room cannot be booked", () => {
  const span = { fromMs: at(11), toMs: at(12) };
  assert.deepEqual([whyNotBook(null, span), whyNotBook(room, null), whyNotBook(room, { fromMs: at(13), toMs: at(14) }), whyNotBook(room, span)], ["rooms.chooseRoom", "rooms.over", "rooms.chooseTime", null]);
});

test("a chosen start lost during booking keeps the choice, but replaces every clashing offer with a free one", () => {
  const chosen = chooseStart(keepStart(null, ask()), ask(), at(11, 30));
  const refreshed = ask({ room: taken(11) });
  assert.equal(keepStart(chosen, { ...refreshed, mineNow: true }), chosen, "no change while waiting for the server");
  assert.equal(keepStart(chosen, refreshed), chosen);
  assert.deepEqual(times(offersNow(chosen, refreshed)), ["12:00", "15:00", "15:30"]);
  for (const fromMs of offersNow(chosen, refreshed)) {
    assert.equal(whyNotBook(refreshed.room, { fromMs, toMs: fromMs + HOUR_MS }), null);
  }
  const replacement = chooseStart(chosen, refreshed, at(15));
  assert.deepEqual(offersNow(replacement, refreshed), offersNow(chosen, refreshed), "the new free choices stay after picking one");
  const full = ask({ room: { ...room, taken: [{ fromMs: at(8), toMs: at(18) }] } });
  assert.deepEqual(offersNow(chosen, full), [], "no unavailable time is offered on a full day");
});

test("booking form cannot submit a chosen start extending beyond closing after duration changes", () => {
 assert.equal(whyNotBook(room,{fromMs:at(17),toMs:at(19)}),"rooms.outsideHours");
 assert.equal(whyNotBook(room,{fromMs:at(7,45),toMs:at(8,15)}),"rooms.outsideHours");
});

test("native booking date values stay in the local calendar and reject invalid or past days", () => {
 assert.equal(bookingDateValue(DAY),"2026-12-25");
 assert.equal(bookingDayFromValue("2026-12-26",at(10)),at(0,0,26));
 assert.equal(bookingDayFromValue("2026-02-31",at(0,0,1)),null);
 assert.equal(bookingDayFromValue("2026-12-24",at(10)),null);
 assert.equal(bookingDayFromValue("",at(10)),null);
});

test("native start slots preserve a clashing selected time while disabling occupied and out-of-hours choices", () => {
 const slots=bookingStartSlots(ask(),at(13));
 assert.ok(slots.some(slot=>slot.fromMs===at(10,45)&&slot.available));
 assert.equal(slots.find(slot=>slot.fromMs===at(13))?.available,false);
 assert.ok(slots.every(slot=>slot.fromMs>=at(10,45)&&slot.fromMs<=at(17)));
 const extended=bookingStartSlots(ask({lengthMs:2*HOUR_MS}),at(17));
 assert.equal(extended.find(slot=>slot.fromMs===at(17))?.available,false);
 assert.equal(bookingStartSlots(ask({nowMs:at(19)}),null).length,0);
});

test("date and start selections obey the server booking horizon exactly", () => {
 const now=at(10,40), last=now+MEETING_RESERVATION_MAX_AHEAD_MS, day=new Date(last).setHours(0,0,0,0);
 assert.equal(bookingDayFromValue(bookingDateValue(last),now),day);
 assert.equal(bookingDayFromValue(bookingDateValue(nextDay(day)),now),null);
 const boundaryAsk=ask({dayMs:day,nowMs:now,room:{...room,taken:[]}});
 assert.ok(bookingStartSlots(boundaryAsk,null).some(slot=>slot.available));
 assert.ok(bookingStartSlots(boundaryAsk,null).filter(slot=>slot.available).every(slot=>slot.fromMs<=last));
 assert.equal(whyNotBook(room,{fromMs:at(10),toMs:at(11)},now),"booking.invalidTime");
});
