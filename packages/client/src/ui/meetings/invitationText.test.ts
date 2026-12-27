import assert from "node:assert/strict";
import test from "node:test";
import { isCreateMeetingReservation, MEETING_RESERVATION_MAX_TITLE_CHARS } from "@gammyverse/shared";
import { copyInvitation, copyMeetingRoom, defaultMeetingTitle, invitationText } from "./invitationText";
import { createMeetingRoomUrl } from "./meetingRoute";

const officeId = "11111111-2222-3333-4444-555555555555", origin = "https://office.example";
const booking = { room: "booked room & B", title: "Planning", place: "Meeting room B", fromMs: new Date(2026, 11, 28, 11, 30).getTime(), toMs: new Date(2026, 11, 28, 12, 30).getTime() };

test("the English invitation names the title, absolute day, start, end and booked room with a members-only link", () => {
  const text = invitationText(booking, "en", origin, officeId);
  assert.equal(text, ["Planning", "Monday, 28 December 2026 11:30 to 12:30", "Meeting room B", createMeetingRoomUrl(origin, officeId, booking.room), "This link works only for members of this office"].join("\n"));
  const url = new URL(text.split("\n")[3]);
  assert.equal(url.searchParams.get("room"), booking.room);
  assert.deepEqual([...url.searchParams.keys()], ["room"], "a booked-room destination contains no membership or media token");
  assert.equal(url.hash, "");
});

test("the Thai invitation uses Thai day and time words and names the booked room even while elsewhere", () => {
  const text = invitationText({ ...booking, title: "วางแผนงาน", place: "ห้องประชุม ข" }, "th", origin, officeId);
  assert.equal(text, ["วางแผนงาน", "วันจันทร์ที่ 28 ธันวาคม 2569 11:30 ถึง 12:30", "ห้องประชุม ข", createMeetingRoomUrl(origin, officeId, booking.room), "ลิงก์นี้ใช้ได้เฉพาะสมาชิกของออฟฟิศ"].join("\n"));
});

test("the default title says whose meeting it is in each language", () => {
  assert.equal(defaultMeetingTitle(" Ann ", "en"), "Ann's meeting");
  assert.equal(defaultMeetingTitle(" สมชาย ใจดี ", "th"), "ประชุมของ สมชาย ใจดี");
});

test("long names keep the translated words and fit the server limit without splitting graphemes", () => {
  for (const language of ["th", "en"] as const) {
    for (const cluster of ["กี้", "👨‍👩‍👧‍👦", "e\u0301"]) {
      const title = defaultMeetingTitle(cluster.repeat(100), language);
      assert.ok(title.length <= MEETING_RESERVATION_MAX_TITLE_CHARS);
      const name = language === "th" ? title.replace(/^ประชุมของ /, "") : title.replace(/'s meeting$/, "");
      assert.equal(name.length % cluster.length, 0);
      assert.equal(name, cluster.repeat(name.length / cluster.length));
      assert.ok(language === "th" ? title.startsWith("ประชุมของ ") : title.endsWith("'s meeting"));
      assert.ok(isCreateMeetingReservation({ zoneId: booking.room, title, startsAt: new Date(booking.fromMs).toISOString(), endsAt: new Date(booking.toMs).toISOString() }, booking.fromMs));
    }
  }
});

test("clipboard success writes the whole invitation, refusal preserves the caller's text", async () => {
  const text = invitationText(booking, "en", origin, officeId), written: string[] = [];
  assert.equal(await copyInvitation(text, async (value) => { written.push(value); }), "copied");
  assert.deepEqual(written, [text]);
  assert.equal(await copyInvitation(text, async () => { throw new Error("Permission refused"); }), "refused");
  assert.equal(text, invitationText(booking, "en", origin, officeId));
});

test("clipboard absence is a refusal that the panel can recover from", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  try {
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: {} });
    assert.equal(await copyInvitation("Invitation"), "refused");
  } finally {
    if (previous) Object.defineProperty(globalThis, "navigator", previous);
    else Reflect.deleteProperty(globalThis, "navigator");
  }
});

test("copying while in another room preserves the exact refused invitation for retry without issuing a link", async () => {
  const links: string[] = [], writes: string[] = [];
  const copyLink = (url: string) => { links.push(url); };
  await copyMeetingRoom({ here: "standing-room" }, "en", origin, officeId, copyLink);
  const refused = await copyMeetingRoom({ booking, here: "standing-room" }, "en", origin, officeId, copyLink, async (text) => {
    writes.push(text);
    throw new Error("Denied");
  });
  assert.equal(refused, invitationText(booking, "en", origin, officeId));
  assert.equal(await copyMeetingRoom({ booking, here: "standing-room" }, "en", origin, officeId, copyLink, async (text) => { writes.push(text); }), null);
  assert.deepEqual(writes, [refused, refused]);
  assert.deepEqual(links, [createMeetingRoomUrl(origin, officeId, "standing-room")]);
});
