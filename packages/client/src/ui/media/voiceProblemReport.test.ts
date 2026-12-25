import assert from "node:assert/strict";
import test from "node:test";
import { DisconnectReason, RoomEvent } from "livekit-client";
import { PlainError } from "../entry/plainRequest";
import { browserFamily } from "./browserFamily";
import { refusalOf } from "./officeConnectionCheck";
import { OUTAGE_GAP_MS, PROBLEM_AFTER_MS, VoiceProblemReporter, watchJoin } from "./voiceProblemReport";
import type { VoiceRoom, VoiceRoomAdapter } from "./voiceRoomSession";

const flush = async () => { for (let turn = 0; turn < 10; turn++) await Promise.resolve(); };
function page() {
  const sent: string[] = []; let nowMs = 0, stored = true;
  const reporter = new VoiceProblemReporter(async (reason, way) => { sent.push(`${reason} ${way}`); return stored; }, () => nowMs);
  /** One attempt to join, as the session makes it. */
  const join = async (outcome: "works" | "no answer" | "no way" | "walked on" | "refused") => {
    let signal = () => {};
    const room = { connect: async () => { if (outcome === "no way") signal(); if (outcome !== "works") throw Object.assign(new Error(outcome), { reasonName: outcome === "walked on" ? "Cancelled" : "InternalError", ...(outcome === "refused" ? { status: 403 } : {}) }); },
      on(event: string, listener: () => void) { if (event === RoomEvent.SignalConnected) signal = listener; return this; } };
    const adapter = watchJoin({ room, events: RoomEvent, disconnectError: (reason?: DisconnectReason) => new Error(String(reason)), authorizationDenied: () => false } as unknown as VoiceRoomAdapter<VoiceRoom>, reporter);
    await adapter.room.connect("url", "ticket").catch(cause => assert.equal((cause as Error).message, outcome, "the session sees the same failure"));
    await flush();
  };
  return { sent, reporter, join, later: (ms: number) => { nowMs += ms; }, storing: (works: boolean) => { stored = works; } };
}

test("somebody without voice for twenty seconds is reported once, with the reason", async () => {
  const p = page(); await p.join("no way"); assert.deepEqual(p.sent, []);
  p.later(PROBLEM_AFTER_MS); await p.join("no way"); await p.join("no way"); assert.deepEqual(p.sent, ["blocked null"]);
  await p.join("no answer"); assert.deepEqual(p.sent, ["blocked null", "no-answer null"]);
});

test("a short outage, a person who walks on and a refused ticket are no network problem", async () => {
  const p = page(); await p.join("no answer"); p.later(PROBLEM_AFTER_MS / 2); await p.join("works"); p.later(PROBLEM_AFTER_MS / 2); await p.join("no answer");
  for (const outcome of ["walked on", "refused"] as const) { p.later(PROBLEM_AFTER_MS); await p.join(outcome); }
  assert.deepEqual(p.sent, []);
});

test("a report that did not arrive is sent again next time", async () => {
  const p = page(); p.storing(false); await p.reporter.report("no-sound", "tcp"); p.storing(true); await p.reporter.report("no-sound", "tcp"); await p.reporter.report("no-sound", "tcp");
  assert.deepEqual(p.sent, ["no-sound tcp", "no-sound tcp"]);
});

test("only the family of the browser is told", () => {
  const chrome = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
  assert.equal(browserFamily(chrome), "chrome"); assert.equal(browserFamily(`${chrome} Edg/140.0`), "edge"); assert.equal(browserFamily(`${chrome} OPR/120.0`), "other");
  assert.equal(browserFamily("Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0"), "firefox");
  assert.equal(browserFamily("Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"), "safari"); assert.equal(browserFamily(""), "other");
});

test("a refused test says how long to wait, or that one must belong to the office", () => {
  const refused = (status: number, answer?: unknown) => refusalOf(new PlainError("", { kind: "refused", status, answer }));
  assert.deepEqual(refused(429, { retryAfterSeconds: 17 }), { kind: "wait", seconds: 17 }); assert.deepEqual(refused(403), { kind: "notAllowed" }); assert.deepEqual(refused(500), { kind: "failed" }); assert.deepEqual(refusalOf(new Error("x")), { kind: "failed" });
});

test("two short failures are not one long outage: not with a time without conversation between them, and not an hour apart", async () => {
  const left = page(); await left.join("no answer"); left.reporter.noConversation(); left.later(PROBLEM_AFTER_MS); await left.join("no answer"); assert.deepEqual(left.sent, []);
  const asleep = page(); await asleep.join("no answer"); asleep.later(OUTAGE_GAP_MS + 1); await asleep.join("no answer"); assert.deepEqual(asleep.sent, []);
  asleep.later(PROBLEM_AFTER_MS); await asleep.join("no answer"); assert.deepEqual(asleep.sent, ["no-answer null"]);
});
