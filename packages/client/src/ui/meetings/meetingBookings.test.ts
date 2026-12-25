import assert from "node:assert/strict";
import test from "node:test";
import { bookAgain, bookRoom, giveBackRoom } from "./meetingBookings.js";

const answers = (status: number | "offline") => {
  const calls: string[] = [];
  return { calls, request: async (url: string, init: RequestInit) => { calls.push(`${init.method} ${url}`); if (status === "offline") throw new TypeError("Failed to fetch"); return new Response(JSON.stringify({ error: "raw text of the server" }), { status }); } };
};

test("giving a room back and Undo use the same booking", async () => {
  const { calls, request } = answers(200);
  assert.equal(await giveBackRoom("/bookings/7", request), null);
  assert.equal(await bookAgain("/bookings/7", request), null);
  assert.deepEqual(calls, ["DELETE /bookings/7", "POST /bookings/7/restore"]);
});

test("every problem says what is true now, and only a lost answer may be tried again", async () => {
  assert.deepEqual(await giveBackRoom("/b", answers("offline").request), { text: ["booking.notGivenBack"], retry: true });
  assert.deepEqual(await giveBackRoom("/b", answers(404).request), { text: ["booking.goneAlready"], retry: false });
  assert.deepEqual(await bookAgain("/b", answers("offline").request), { text: ["booking.notUndone"], retry: true });
  assert.deepEqual(await bookAgain("/b", answers(500).request), { text: ["booking.notUndone"], retry: true });
  assert.deepEqual(await bookAgain("/b", answers(409).request), { text: ["booking.takenMeanwhile"], retry: false });
  assert.deepEqual(await bookAgain("/b", answers(404).request), { text: ["booking.tooLate"], retry: false });
});

test("a booking that somebody else was faster with names that, and nothing of the server is read out", async () => {
  const booking = { zoneId: "one", title: "Plan", attendeeCount: 1, startsAt: "a", endsAt: "b" };
  assert.equal(await bookRoom("/b", booking, answers(201).request), null);
  assert.deepEqual(await bookRoom("/b", booking, answers(409).request), { text: ["booking.takenMeanwhile"], retry: false });
  assert.deepEqual(await bookRoom("/b", booking, answers("offline").request), { text: ["booking.notBooked"], retry: true });
});
