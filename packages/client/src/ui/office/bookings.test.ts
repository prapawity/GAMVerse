import assert from "node:assert/strict";
import test from "node:test";
import { HOUR_MS } from "../frame/clock";
import { appointmentsToday, bookingsToManage, meetingNow, roomsOf, type Reservation } from "./bookings";
import { NOW, zone } from "./testOffice";

const entry = (id: string, fromH: number, part: Partial<Reservation> = {}): Reservation => ({ id, zoneId: "one", zoneName: "Room 1", title: id, attendeeCount: 1, createdBy: "me", startsAt: new Date(NOW + fromH * HOUR_MS).toISOString(), endsAt: new Date(NOW + (fromH + 1) * HOUR_MS).toISOString(), ...part });
const ready = (...items: Reservation[]) => ({ state: "ready", items }) as const;
const ids = (list: readonly { id: string }[]) => list.map(({ id }) => id);

test("my day has only what I booked myself for today, in the order of the day", () => {
  const list = appointmentsToday(ready(entry("late", 3), entry("early", 1), entry("theirs", 2, { createdBy: "ann" }), entry("tomorrow", 24)), "me", NOW);
  assert.deepEqual(list.state === "ready" && ids(list.items), ["early", "late"]);
  assert.deepEqual(appointmentsToday({ state: "offline" }, "me", NOW), { state: "offline" });
});

test("every meeting room is in the plan, with its taken times", () => {
  const list = roomsOf(ready(entry("b", 2), entry("a", 1)), [zone("one"), zone("two"), zone("desk", { kind: "private" })], { one: 8 });
  assert.deepEqual(list.state === "ready" && list.items.map((room) => [room.id, room.seats, room.taken.length]), [["one", 8, 2], ["two", 0, 0]]);
});

test("a meeting runs from its first to before its last moment", () => {
  assert.equal(meetingNow(ready(entry("a", 0)), "one", NOW)?.title, "a");
  assert.equal(meetingNow(ready(entry("a", -1)), "one", NOW), null);
  assert.equal(meetingNow(ready(entry("a", 0)), "two", NOW), null);
});

test("only who runs the office sees bookings of others to give back, with the name, and mine first", () => {
  const all = ready(entry("theirs", 1, { createdBy: "ann", createdByName: "Ann" }), entry("mine", 2), entry("over", -2));
  assert.deepEqual(ids(bookingsToManage(all, "me", NOW, false)), ["mine"]);
  assert.deepEqual(bookingsToManage(all, "me", NOW, true).map(({ title }) => title), ["mine", "theirs · Ann"]);
});
