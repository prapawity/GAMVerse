import assert from "node:assert/strict";
import test from "node:test";
import { DisconnectReason, RoomEvent, type Room } from "livekit-client";
import { ACCESS_REVOKED_CLOSE_CODE, CONNECTION_GRACE_MS, NO_PLACE_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE, SERVER_RESTART_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE } from "@gammyverse/shared";
import { CONSENTED_CLOSE_CODE } from "../connection/officeReconnection";
import { officeVoiceListener, openOfficeVoice, tellOfficeAgain, voiceOutsideOffice, voiceThroughConnection, type OfficeVoiceParts } from "./officeVoice";
import { VoiceAudience } from "./voiceAudience";
import { PLANNED_RESTART_HOLD_MS, VoiceHold } from "./voiceHold";
import type { VoiceTarget } from "./voiceTarget";

const DROPPED_CLOSE_CODE = 1006;
const meeting: VoiceTarget = { kind: "meeting", id: "room", officeId: "office", sessionKey: "session" };
const flush = async () => { for (let turn = 0; turn < 40; turn++) await Promise.resolve(); };

class FakeRoom {
  state = "connecting"; activeSpeakers = []; remoteParticipants = new Map(); permissions: { allowAll: boolean; people: string[] }[] = [];
  private readonly handlers = new Map<string, Set<(...args: unknown[]) => void>>();
  localParticipant = { audioTrackPublications: new Map(), videoTrackPublications: new Map(), trackPublications: new Map(),
    setMicrophoneEnabled: async () => {}, setCameraEnabled: async () => {}, setScreenShareEnabled: async () => {},
    setTrackSubscriptionPermissions: (allowAll: boolean, entries: { participantIdentity: string }[]) => { this.permissions.push({ allowAll, people: entries.map(entry => entry.participantIdentity) }); } };
  on(event: string, handler: (...args: unknown[]) => void) { this.handlers.set(event, (this.handlers.get(event) ?? new Set()).add(handler)); return this; }
  off(event: string, handler: (...args: unknown[]) => void) { this.handlers.get(event)?.delete(handler); return this; }
  emit(event: string, ...args: unknown[]) { this.handlers.get(event)?.forEach(handler => handler(...args)); }
  async connect() { this.state = "connected"; this.emit("connected"); }
  async disconnect() { this.state = "disconnected"; }
  as() { return this as unknown as Room; }
}
function office() {
  /** What the watcher of the own microphone was told. */
  const care: string[] = [];
  const calls: string[] = []; const note = (name: string) => (...args: unknown[]) => { calls.push([name, ...args.map(value => value instanceof FakeRoom ? "room" : typeof value === "object" && value ? "…" : String(value))].join(" ")); };
  const audience = new VoiceAudience(() => new Set(), () => "me");
  audience.know({ kind: "meeting", mediaTarget: { id: "room" }, members: [{ sessionId: "me", mediaIdentity: "me-media" }, { sessionId: "anna", mediaIdentity: "anna-media" }] });
  const parts: OfficeVoiceParts = {
    audience, viewer: { roomChanged: note("viewer.room"), participantsChanged: note("viewer.participants"), speakersChanged: note("viewer.speakers") },
    share: { roomChanged: () => {}, lineChanged: works => { calls.push(`share line ${works}`); }, tracksChanged: () => {} },
    output: { attach: note("sound on"), detach: note("sound off"), detachAll: matches => { calls.push(`all sound off, spotlight ${matches!({ username: "x", kind: "spotlight", source: "microphone" })}`); } },
    showState: note("state"), showRoom: note("room"), showSpeakers: note("speakers"), showOwnTracks: note("own"), reportActivity: note("activity"), prepareMicrophone: note("microphone"), notice: note("notice"),
    problems: { noConversation() { care.push("no conversation"); } },
    microphone: { sessionChanged({ muted, connected }) { care.push(`session ${muted ? "off" : "on"}${connected ? "" : ", away"}`); }, roomChanged(room) { care.push(`room ${room !== null}`); }, trackChanged(track) { care.push(`track ${track !== null}`); }, deviceStopped: async () => { calls.push("microphone stopped"); }, onDeliveryChanged() {}, onNothingSent() {} },
  };
  return { calls, care, parts };
}

test("entering a room tells the media server who may listen, as soon as the connection stands", async () => {
  const { calls, parts } = office(); const room = new FakeRoom(); const listener = officeVoiceListener(parts);
  listener.roomChanged!(room.as(), meeting);
  assert.deepEqual(calls, ["viewer.room room", "all sound off, spotlight false", "room room meeting"], "nobody hears anything of this room yet");
  await room.connect();
  assert.deepEqual(room.permissions, [{ allowAll: false, people: ["anna-media"] }]);
});

const works = (connected: boolean) => ({ target: meeting, connected, muted: false, busy: false, reconnecting: !connected, problem: null, error: null });
test("the office shows a microphone as on only while its sound gets through", () => {
  const { calls, parts } = office(); const listener = officeVoiceListener(parts); const room = new FakeRoom(); listener.roomChanged!(room.as(), meeting);
  const told = () => calls.splice(0).filter(call => call.startsWith("activity")); told();
  listener.stateChanged(works(true)); listener.stateChanged(works(true)); assert.deepEqual(told(), ["activity room"]);
  listener.stateChanged(works(false)); room.emit(RoomEvent.TrackMuted); assert.deepEqual(told(), ["activity null"]);
  listener.stateChanged(works(true)); assert.deepEqual(told(), ["activity room"]);
});

test("a camera that is switched on reaches the preview, the office and the listener list; a microphone is prepared too", () => {
  const { calls, parts } = office(); let refreshed = 0; const listener = officeVoiceListener({ ...parts, audience: { enter() {}, refresh() { refreshed++; } } }); const room = new FakeRoom().as(); listener.roomChanged!(room, meeting); listener.stateChanged(works(true)); calls.length = 0;
  listener.localTracksChanged!(room, { source: "camera" } as never); assert.equal(refreshed, 1); assert.deepEqual(calls, ["own room", "activity room"]);
  listener.localTracksChanged!(room, { source: "microphone", audioTrack: {} } as never); assert.equal(refreshed, 2); assert.equal(calls.at(-1), "microphone room …");
});

test("only sound is played, and a room that was left reports nothing any more", () => {
  const { calls, parts } = office(); const listener = officeVoiceListener(parts); const room = new FakeRoom(); listener.roomChanged!(room.as(), meeting); listener.stateChanged(works(true)); calls.length = 0;
  const participant = { identity: "anna-0123456789abcdef", name: "Anna" } as never;
  for (const kind of ["video", "audio"]) { listener.trackSubscribed!(room.as(), { kind } as never, { source: "microphone" } as never, participant, meeting); listener.trackUnsubscribed!(room.as(), { kind } as never, participant); }
  assert.deepEqual(calls, ["sound on … …", "sound off …"]);
  room.emit(RoomEvent.TrackMuted); assert.equal(calls.at(-1), "activity room");
  listener.roomChanged!(null, null); assert.equal(calls.at(-1), "activity null"); const said = calls.length;
  room.emit(RoomEvent.TrackMuted); assert.equal(calls.length, said);
});

function voice() {
  const { calls, care, parts } = office(); const page = { document: Object.assign(new EventTarget(), { visibilityState: "visible" }), window: new EventTarget() };
  let online = true; let tokens = 0; let asked = 0; const rooms: FakeRoom[] = []; const waiting: (() => void)[] = [];
  const opened = openOfficeVoice({ parts, page, askForPlace: () => { asked++; }, currentTarget: () => meeting, dependencies: {
    createRoom: async () => { const room = new FakeRoom(); rooms.push(room); return { room: room.as(), events: RoomEvent, disconnectError: () => new Error("gone"), authorizationDenied: () => false }; },
    fetchToken: async () => { tokens++; if (!online) throw new Error("offline"); return { url: "wss://voice", token: "ticket" }; },
    schedule: callback => { waiting.push(callback); return () => { waiting.splice(waiting.indexOf(callback), 1); }; },
  } });
  return { ...opened, calls, care, parts, page, rooms, waiting, tokens: () => tokens, asked: () => asked, network: (up: boolean) => { online = up; } };
}

test("voice tries again at once when the network returns, and rests while the browser has put the page away", async () => {
  const f = voice(); f.session.setTarget(meeting); await flush(); assert.equal(f.rooms.length, 1);
  f.network(false); f.rooms[0]!.emit(RoomEvent.Disconnected, DisconnectReason.SIGNAL_CLOSE); await flush(); assert.equal(f.waiting.length, 1);
  f.network(true); f.page.window.dispatchEvent(new Event("online")); await flush();
  assert.equal(f.waiting.length, 0); assert.equal(f.rooms.length, 2); assert.equal(f.tokens(), 2);
  f.page.window.dispatchEvent(new Event("pagehide")); await flush(); assert.equal(f.rooms[1]!.state, "disconnected");
  f.page.window.dispatchEvent(new Event("pageshow")); await flush(); assert.equal(f.asked(), 1); assert.equal(f.rooms.length, 3);
  await f.close(); f.page.window.dispatchEvent(new Event("pageshow")); f.page.window.dispatchEvent(new Event("online")); await flush();
  assert.equal(f.asked(), 1); assert.equal(f.rooms.length, 3, "a closed session does not come back"); assert.equal(f.rooms[2]!.state, "disconnected");
});

test("a lost office connection keeps voice for the hold; only a longer loss or a final goodbye ends it", () => {
  const calls: string[] = []; let timeUp = () => {}; let heldForMs = 0; let kept = 0;
  const hold = new VoiceHold(() => {}, (callback, delayMs) => { timeUp = callback; heldForMs = delayMs; return () => { timeUp = () => {}; }; });
  const session = { suspend: (reason?: string, keepMedia = true) => { calls.push(`suspend ${reason}${keepMedia ? "" : ", camera and screen off"}`); }, resume: (target: unknown, reason?: string) => { calls.push(`resume ${target} ${reason}`); }, suppressMedia: () => { calls.push("microphone and camera off"); } };
  const intent = { reset: () => { calls.push("forget what waits"); } };
  const connection = voiceThroughConnection(hold, { keep: () => { kept++; } }, () => session, () => calls.push("leave place"));
  assert.deepEqual(calls.splice(0), ["resume null realtime"], "the line stands");
  connection.lost(); assert.equal(hold.held, true); assert.equal(kept, 1, "the people who hear me stay the same"); assert.deepEqual(calls, [], "the conversation goes on"); assert.equal(connection.ended(DROPPED_CLOSE_CODE), true, "the time runs on while the page returns"); assert.deepEqual(calls, []); assert.equal(heldForMs, CONNECTION_GRACE_MS);
  timeUp(); assert.deepEqual(calls, ["leave place", "suspend realtime, camera and screen off"]);
  connection.returned(); assert.equal(calls.at(-1), "resume null realtime");
  for (const code of [CONSENTED_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE, ACCESS_REVOKED_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE]) { calls.length = 0; hold.end(); connection.lost(); assert.equal(connection.ended(code), false); assert.equal(hold.held, false, "a kick ends the hold at once"); assert.deepEqual(calls, ["microphone and camera off", "suspend realtime, camera and screen off"]); }
  for (const code of [SIGN_IN_CHANGED_CLOSE_CODE, NO_PLACE_CLOSE_CODE]) { calls.length = 0; connection.lost(); assert.equal(connection.ended(code), false); assert.deepEqual([hold.held, ...calls], [false, "suspend realtime, camera and screen off"]); }
  calls.length = 0; assert.equal(connection.ended(DROPPED_CLOSE_CODE), false); assert.deepEqual(calls, ["suspend realtime, camera and screen off"]);
  // A planned restart closes the line for good at once, and everybody has time to return.
  calls.length = 0; hold.end(); assert.equal(connection.ended(SERVER_RESTART_CLOSE_CODE), true); assert.equal(heldForMs, PLANNED_RESTART_HOLD_MS); assert.deepEqual(calls, []);
  voiceOutsideOffice(hold, session, intent, true); assert.equal(hold.held, true, "a failed try changes nothing"); assert.deepEqual(calls, []);
  connection.returned(); calls.length = 0; timeUp(); assert.deepEqual(calls, [], "who is back in the office is not sent away when the time is up"); assert.equal(hold.held, false);
  connection.ended(SERVER_RESTART_CLOSE_CODE); voiceOutsideOffice(hold, session, intent, false); assert.equal(hold.held, false); assert.deepEqual(calls, ["suspend realtime, camera and screen off", "forget what waits", "microphone and camera off", "suspend realtime, camera and screen off"]);
});

test("a restarted office is told about the microphone of a conversation that has gone on, but not while nobody hears it", () => {
  const told: string[] = []; const report = (room: string) => told.push(room);
  tellOfficeAgain({ heard: true }, [null, "talk", null], report); assert.deepEqual(told, ["talk"]);
  tellOfficeAgain({ heard: false }, ["talk"], report); tellOfficeAgain(null, ["talk"], report); tellOfficeAgain({ heard: true }, [null], report); assert.equal(told.length, 1);
});

test("who enters a restarted office anew is not sent out of voice when the time of the lost line is up", () => {
  const calls: string[] = []; let timeUp = () => {};
  const hold = new VoiceHold(() => {}, callback => { timeUp = callback; return () => { timeUp = () => {}; }; });
  const session = { suspend: () => { calls.push("suspend"); }, resume: () => { calls.push("resume"); }, suppressMedia: () => { calls.push("off"); } };
  const enter = () => voiceThroughConnection(hold, { keep: () => {} }, () => session, () => calls.push("leave place"));
  const before = enter(); before.lost(); assert.equal(before.ended(DROPPED_CLOSE_CODE), true); calls.length = 0;
  enter(); assert.equal(hold.held, true, "the others may still be on their way");
  timeUp(); assert.deepEqual(calls, ["resume"]); assert.equal(hold.held, false);
});

test("a microphone that went away by itself is looked into; a camera, or a colleague's mute, is said as it is", () => {
  const { calls, parts } = office(); const listener = officeVoiceListener(parts);
  listener.notice!("stopped working", "microphone"); listener.notice!("camera stopped", "camera"); listener.notice!("muted by a colleague");
  assert.deepEqual(calls, ["microphone stopped", "notice camera stopped", "notice muted by a colleague"]);
});

test("the watcher of the own microphone is told about the session, the room and the track, and what it finds reaches the others", () => {
  const { calls, care, parts } = office(); const listener = officeVoiceListener(parts), room = new FakeRoom(), state = { target: meeting, connected: true, muted: false, busy: false, reconnecting: false, problem: null, error: null };
  listener.stateChanged(state); listener.roomChanged!(room.as(), meeting); listener.localTracksChanged!(room.as());
  room.localParticipant.audioTrackPublications.set("m", { source: "microphone", audioTrack: {} }); listener.localTracksChanged!(room.as());
  assert.deepEqual(care, ["session on", "room true", "track false", "track true"]);
  calls.length = 0; parts.microphone.onDeliveryChanged(); assert.deepEqual(calls, ["activity room"], "a microphone taken away by the computer is told to the others");
  listener.stateChanged({ ...state, connected: false }); calls.length = 0; parts.microphone.onDeliveryChanged(); assert.deepEqual(calls, [], "nothing is shown as on while the line is dead");
  listener.stateChanged(state);
  care.length = 0; listener.stateChanged({ ...state, target: null, connected: false, muted: true }); listener.roomChanged!(null, null);
  assert.deepEqual(care, ["session off, away", "no conversation", "room false"]);
});

test("a microphone without a device behind it is switched off in the session", async () => {
  const f = voice(), shown = () => f.care.filter(told => told.startsWith("session")).at(-1);
  f.session.setTarget(meeting); await flush(); await f.session.setMuted(false); assert.equal(shown(), "session on");
  f.parts.microphone.onNothingSent(); await flush(); assert.equal(shown(), "session off"); await f.close();
});

test("the owner of the shared screen hears of every room, of the line and of what a colleague stops", () => {
  const { parts } = office(), heard: string[] = [], room = new FakeRoom(), publication = { source: "screen_share" } as never;
  const listener = officeVoiceListener({ ...parts, share: { roomChanged: (now, target) => { heard.push(`room ${now !== null} ${target?.conversationId}`); }, lineChanged: on => { heard.push(`line ${on}`); }, tracksChanged: (now, what) => { heard.push(`tracks ${now === room.as()} ${what === publication}`); } } });
  listener.roomChanged!(room.as(), { ...meeting, conversationId: "talk" }); listener.stateChanged(works(true)); listener.localTracksChanged!(room.as(), publication); listener.localTracksChanged!(room.as()); listener.roomChanged!(null, null);
  assert.deepEqual(heard, ["room true talk", "line true", "tracks true true", "tracks true false", "room false undefined"]);
});

test("the voice session of the office leaves the shared screen alone when it goes from room to room", async () => {
  const f = voice(), stopped: string[] = []; f.session.setTarget(meeting); await flush();
  for (const source of ["camera", "screen_share"]) f.rooms[0]!.localParticipant.videoTrackPublications.set(source, { source, isMuted: false, track: { kind: "video", mediaStreamTrack: { readyState: "live" }, stop: () => stopped.push(source) } });
  f.session.leave(); await flush(); assert.deepEqual(stopped, ["camera"]);
});

test("the list of who receives what knows the new room before the shared screen does", () => {
  const { parts } = office(), order: string[] = [], { audience } = parts, enter = audience.enter.bind(audience);
  audience.enter = (...args) => { order.push("list"); enter(...args); }; parts.share.roomChanged = () => { order.push("screen"); };
  officeVoiceListener(parts).roomChanged!(new FakeRoom().as(), meeting); assert.deepEqual(order, ["list", "screen"]);
});
