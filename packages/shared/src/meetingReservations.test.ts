import assert from "node:assert/strict";
import test from "node:test";
import { isCreateMeetingReservation, isMeetingReservationTitle, isMeetingReservationTime, MEETING_RESERVATION_MAX_TITLE_CHARS, MEETING_RESERVATION_MAX_AHEAD_MS, MEETING_RESERVATION_MIN_DURATION_MS, MEETING_RESERVATION_MAX_DURATION_MS } from "./meetingReservations.js";

const NOW = Date.parse("2026-11-03T00:00:00Z");
const VALID = { zoneId: "meeting-1", title: "Weekly sync", startsAt: "2026-11-03T01:00:00+01:00", endsAt: "2026-11-03T01:30:00+01:00" };

test("the title field and reservation payload share trimmed title bounds", () => {
  for (const title of ["AB", "  AB  ", "ทดสอบ", "a".repeat(MEETING_RESERVATION_MAX_TITLE_CHARS), ` ${"a".repeat(MEETING_RESERVATION_MAX_TITLE_CHARS)} `]) {
    assert.equal(isMeetingReservationTitle(title), true);
    assert.equal(isCreateMeetingReservation({ ...VALID, title }, NOW), true);
  }
  for (const title of [null, undefined, 2, {}, "", " ", "A", " A ", "a".repeat(MEETING_RESERVATION_MAX_TITLE_CHARS + 1)]) {
    assert.equal(isMeetingReservationTitle(title), false);
    assert.equal(isCreateMeetingReservation({ ...VALID, title }, NOW), false);
  }
});

test("numeric time validation preserves inclusive slot boundaries", () => {
  const minimum = MEETING_RESERVATION_MIN_DURATION_MS;
  for (const [start, end] of [[NOW, NOW + minimum], [NOW - 60_000, NOW - 60_000 + minimum], [NOW, NOW + MEETING_RESERVATION_MAX_DURATION_MS], [NOW + MEETING_RESERVATION_MAX_AHEAD_MS, NOW + MEETING_RESERVATION_MAX_AHEAD_MS + minimum]]) {
    assert.equal(isMeetingReservationTime(start!, end!, NOW), true);
    assert.equal(isCreateMeetingReservation({ ...VALID, startsAt: new Date(start!).toISOString(), endsAt: new Date(end!).toISOString() }, NOW), true);
  }
  for (const [start, end] of [[NaN, NOW], [NOW, Infinity], [NOW - 60_001, NOW + minimum], [NOW + MEETING_RESERVATION_MAX_AHEAD_MS + 1, NOW + MEETING_RESERVATION_MAX_AHEAD_MS + 1 + minimum], [NOW, NOW + minimum - 1], [NOW, NOW + MEETING_RESERVATION_MAX_DURATION_MS + 1]]) assert.equal(isMeetingReservationTime(start!, end!, NOW), false);
});

test("meeting reservations accept a future, bounded slot with an explicit timezone", () => {
  assert.equal(isCreateMeetingReservation(VALID, NOW), true);
});

test("meeting reservations reject past, too-far, too-short, and too-long slots", () => {
  assert.equal(isCreateMeetingReservation({ ...VALID, startsAt: "2026-11-02T23:00:00Z", endsAt: "2026-11-02T23:30:00Z" }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, startsAt: "2027-03-01T00:00:00Z", endsAt: "2027-03-01T00:30:00Z" }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, startsAt: "2026-11-03T01:00:00Z", endsAt: "2026-11-03T01:04:00Z" }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, startsAt: "2026-11-03T01:00:00Z", endsAt: "2026-11-03T06:00:00Z" }, NOW), false);
});

test("meeting reservations reject malformed values and timezone-free datetimes", () => {
  assert.equal(isCreateMeetingReservation(null, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, startsAt: "2026-11-03T01:00:00" }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, zoneId: "" }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, title: " " }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, endsAt: "not a date" }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, attendeeCount: 0 }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, attendeeCount: 501 }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, attendeeCount: 2.5 }, NOW), false);
  assert.equal(isCreateMeetingReservation({ ...VALID, attendeeCount: 8 }, NOW), true);
});
