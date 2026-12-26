import assert from "node:assert/strict";
import test from "node:test";
import { isMeetingRecordingMessage } from "@gammyverse/shared";
import { LocalCapture } from "./localCapture";
import { MeetingRecordingSession, type RecordingContext, type RecordingRoom } from "./meetingRecordingSession";

const settle = () => new Promise<void>(resolve => setImmediate(resolve));

function office() {
  const handlers = new Map<string, (payload: unknown) => void>(); const sent: { action: string; zoneId: string; requestId: string; accepted?: boolean }[] = [];
  const room = { sessionId: "me", onMessage: (type: string, handler: (payload: unknown) => void) => { handlers.set(type, handler); return () => handlers.delete(type); },
    send: (_type: string, payload: never) => { assert.ok(isMeetingRecordingMessage(payload), "the server accepts it"); sent.push(payload); } } as unknown as RecordingRoom;
  return { room, handlers, sent, actions: () => sent.map(message => message.action) };
}
function fixture() {
  const { room, handlers, sent, actions } = office(); const saved: string[] = []; let stoppedTracks = 0; let choose: ((stream: MediaStream) => void) | null = null; let asksForScreen = false;
  const recorder: any = { state: "inactive", start() { this.state = "recording"; }, pause() { this.state = "paused"; }, resume() { this.state = "recording"; }, stop() {
    this.state = "inactive"; queueMicrotask(() => { this.ondataavailable({ data: new Blob([" end"]) }); this.onstop(); }); } };
  const track = () => ({ onended: null as (() => void) | null, stop: () => { stoppedTracks++; } }); const picture = track(); const sound = track();
  const stream = { getTracks: () => [picture, sound], getVideoTracks: () => [picture], getAudioTracks: () => [sound] } as unknown as MediaStream;
  const session = new MeetingRecordingSession({
    canCapture: () => true, isTypeSupported: () => true, chooseScreen: () => asksForScreen ? new Promise(resolve => { choose = resolve; }) : Promise.resolve(stream),
    capture: (source, mimeType, events) => new LocalCapture(source, mimeType, events, { createRecorder: () => recorder, schedule: () => () => {} }),
    save: ({ blob }, officeName) => { void blob.text().then(text => saved.push(`${officeName}:${text}`)); },
  });
  let context: RecordingContext = { room, online: true, zoneId: "room", active: true, connected: true, officeName: "Office" };
  const update = (change: Partial<RecordingContext> = {}) => { context = { ...context, ...change }; session.update(context); }; update();
  const say = (status: string, extra: object = {}) => handlers.get("meeting-recording-state")?.({ zoneId: "room", requestId: sent.filter(message => message.action === "request").at(-1)?.requestId ?? "somebody-elses-request", status, requesterSessionId: "me", ...extra });
  return { session, room, handlers, sent, actions, saved, recorder, update, say, picture, stoppedTracks: () => stoppedTracks, askForScreen: () => { asksForScreen = true; }, chooseScreen: () => choose!(stream),
    async record() { await session.request(); say("approved"); assert.equal(session.snapshot.state, "recording"); say("recording", { requesterName: "Me" }); recorder.ondataavailable({ data: new Blob(["talk"]) }); } };
}

test("a recording starts only after everybody has agreed, and is saved when it is stopped", async () => {
  const f = fixture(); assert.deepEqual(f.actions(), ["status"], "asks how things stand on arrival");
  await f.session.request(); assert.equal(f.session.snapshot.state, "awaiting-consent"); assert.equal(f.recorder.state, "inactive");
  f.say("awaiting-consent", { participantCount: 3 }); f.say("consent-progress", { acceptedCount: 2, participantCount: 3 }); assert.deepEqual(f.session.snapshot.consentCounts, { accepted: 2, total: 3 }); assert.equal(f.recorder.state, "inactive");
  f.say("approved"); assert.equal(f.recorder.state, "recording"); assert.equal(f.session.snapshot.isRequester, true);
  f.session.stop(); assert.equal(f.session.snapshot.state, "finalizing");
  assert.equal(f.session.snapshot.isRequester, true, "the office must still keep reload controls hidden until the file is saved");
  f.say("stopped"); await settle();
  assert.deepEqual(f.actions(), ["status", "request", "started", "stop"]); assert.deepEqual(f.saved, ["Office: end"]);
  assert.equal(f.session.snapshot.state, "idle"); assert.equal(f.session.snapshot.isRequester, false); assert.match(f.session.snapshot.notice ?? "", /downloaded/); assert.equal(f.stoppedTracks(), 2);
});

const endings: [string, (f: ReturnType<typeof fixture>) => void, RegExp | null][] = [
  ["somebody new came in", f => f.say("cancelled", { message: "Somebody new entered." }), /Somebody new/],
  ["the server ended it", f => f.say("stopped"), null],
  ["the person walked out", f => f.update({ zoneId: null, active: false }), null],
  ["voice was lost", f => f.update({ connected: false }), /audio disconnected/],
  ["the office connection was lost for good", f => f.update({ room: null, online: false }), null],
  ["the office was closed", f => f.session.close(), null],
  ["the browser ended the screen capture", f => f.picture.onended!(), null],
];
for (const [ending, happen, error] of endings) test(`a running recording is saved, once, when ${ending}`, async () => {
  const f = fixture(); await f.record(); happen(f); await settle();
  assert.deepEqual(f.saved, ["Office:talk end"]); assert.equal(f.session.snapshot.state, "idle"); assert.match(f.session.snapshot.notice ?? "", /downloaded/);
  if (error) assert.match(f.session.snapshot.error ?? "", error); else assert.equal(f.session.snapshot.error, null);
});

test("while the office is out of reach nothing is recorded, and it goes on only when the server says so", async () => {
  const f = fixture(); await f.record(); const own = f.sent.find(message => message.action === "request")!.requestId;
  f.update({ online: false }); assert.equal(f.recorder.state, "paused");
  f.update({ online: true }); assert.equal(f.recorder.state, "paused", "a newcomer may not have agreed"); assert.deepEqual(f.sent.at(-1), { action: "status", zoneId: "room", requestId: own });
  f.say("recording", { requesterName: "Me" }); assert.equal(f.recorder.state, "recording"); assert.deepEqual(f.saved, []);
  f.update({ online: false }); f.update({ online: true }); f.say("none"); await settle();
  assert.deepEqual(f.saved, ["Office:talk end"]); assert.match(f.session.snapshot.error ?? "", /ended while you were reconnecting/);
});

test("a request nobody has agreed to leaves nothing behind", async () => {
  for (const [status, message] of [["declined", /Anna declined/], ["expired", /expired/]] as const) {
    const f = fixture(); await f.session.request(); f.say(status, { declinedBy: "Anna" }); await settle();
    assert.match(f.session.snapshot.error ?? "", message); assert.deepEqual(f.saved, []); assert.equal(f.stoppedTracks(), 2); assert.equal(f.session.snapshot.state, "idle");
  }
});

test("a screen chosen only after leaving the meeting is released, and nobody is asked", async () => {
  const f = fixture(); f.askForScreen(); const asking = f.session.request(); await settle(); f.update({ zoneId: null, active: false }); f.chooseScreen(); await asking;
  assert.equal(f.stoppedTracks(), 2); assert.ok(!f.actions().includes("request")); assert.equal(f.session.snapshot.state, "idle");
});

test("a colleague's request is shown and answered in the same meeting only, and its end is announced", () => {
  const f = fixture(); const ask = (zoneId: string) => f.handlers.get("meeting-recording-consent-request")!({ zoneId, requestId: "somebody-elses-request", requesterName: "Anna" }); const asking = () => f.session.snapshot.pendingConsent?.requesterName;
  ask("another-room"); assert.equal(asking(), undefined);
  ask("room"); assert.equal(asking(), "Anna"); f.session.respond(true);
  assert.deepEqual(f.sent.at(-1), { action: "consent", zoneId: "room", requestId: "somebody-elses-request", accepted: true }); assert.equal(asking(), undefined);
  f.say("recording", { requesterName: "Anna", requesterSessionId: "anna" }); assert.equal(f.session.snapshot.state, "recording"); assert.equal(f.session.snapshot.isRequester, false);
  f.say("stopped", { requesterSessionId: "anna" }); assert.equal(f.session.snapshot.state, "idle"); assert.match(f.session.snapshot.notice ?? "", /ended/);
  f.update({ room: null }); assert.equal(f.handlers.size, 0, "an office that was left is not listened to");
});
