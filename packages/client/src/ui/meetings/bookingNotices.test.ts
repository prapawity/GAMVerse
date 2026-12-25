import assert from "node:assert/strict";
import test from "node:test";
import { BookingNotices, noticeTime } from "./bookingNotices.js";

const notice = (id: string) => ({ id, title: "Weekly sync", zoneName: "Room 1", startsAt: "2026-01-05T03:00:00.000Z", endsAt: "2026-01-05T04:00:00.000Z", givenBackBy: "Olivia" });
function office() {
  const calls: { path: string; method: string; answer(body: unknown, status?: number): Promise<void>; fail(): Promise<void> }[] = [];
  const settled = () => new Promise<void>((done) => { setImmediate(done); });
  const notices = new BookingNotices("/o/booking-notices", (url, init) => new Promise((resolve, reject) => {
    calls.push({ path: url, method: init.method ?? "GET", answer: (body, status = 200) => { resolve(new Response(JSON.stringify(body), { status })); return settled(); }, fail: () => { reject(new TypeError("Failed to fetch")); return settled(); } });
  }));
  return { notices, calls, ids: () => notices.read().map((item) => item.id) };
}

test("a booking that somebody gave back is shown until it is closed, and the server is told", async () => {
  const { notices, calls, ids } = office();
  void notices.load();
  await calls[0]!.answer({ notices: [notice("7"), notice("8"), { id: 9 }] });
  assert.deepEqual(ids(), ["7", "8"], "a line that cannot be read is left out");
  void notices.close("7");
  assert.deepEqual([ids(), calls[1]!.method, calls[1]!.path], [["8"], "POST", "/o/booking-notices/7/close"]);
  void notices.load();
  await calls[2]!.answer({ notices: [notice("7"), notice("8")] });
  assert.deepEqual(ids(), ["8"], "an answer of before the closing does not bring it back");
});

test("when it is booked again the notice goes, an old answer changes nothing, and neither does a lost line", async () => {
  const { notices, calls, ids } = office();
  void notices.load(); void notices.load();
  await calls[1]!.answer({ notices: [notice("7")] });
  await calls[0]!.answer({ notices: [] });
  assert.deepEqual(ids(), ["7"]);
  void notices.load(); await calls[2]!.fail();
  void notices.load(); await calls[3]!.answer({ error: "no" }, 503);
  assert.deepEqual(ids(), ["7"]);
  void notices.load(); await calls[4]!.answer({ notices: [] });
  assert.deepEqual(ids(), []);
});

test("the time says the day once", () => {
  assert.equal((noticeTime(notice("7"), "en").match(/2026/g) ?? []).length, 1);
});
