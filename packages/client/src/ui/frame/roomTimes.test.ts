import assert from "node:assert/strict";
import test from "node:test";
import { clock, dayWords, daysBetween, HOUR_MS, minutesUntil, MINUTE_MS, nextDay } from "./clock";
import { dayEnd, firstStart, goodStarts, isFree, moveStart, onLine, roomNow } from "./roomTimes";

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
