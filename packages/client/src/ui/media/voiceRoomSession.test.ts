import { SessionMediaAccess } from "./sessionMediaAccess";
import assert from "node:assert/strict";
import test from "node:test";
import { mediaControlError } from "./mediaControlError";
import { applyConversationMediaIntent } from "./conversationMediaIntent";
import { effectiveConversationMode } from "../conversations/conversationListening";
import { ConnectionError, DisconnectReason, RoomEvent, type RoomEventCallbacks } from "livekit-client";
import { VoiceRoomSession, VOICE_MEDIA_HOLD_MS } from "./voiceRoomSession.ts";
import { VOICE_FAILURE_REASON_LIMIT_MS, VOICE_RETRY_BASE_MS, VOICE_MEDIA_RELEASE_ATTEMPTS, VOICE_REPAIR_SPREAD_MS, VOICE_RETRY_MAX_DELAY_MS, VOICE_TICKET_LIMIT_MS } from "./voiceRetry.ts";
import { VOICE_LIBRARY_REJOIN_LIMIT_MS } from "./voiceRoomLine.ts";
import type { VoiceRoom, VoiceRoomAdapter, VoiceSessionState } from "./voiceRoomTypes.ts";
import { VoiceTokenError } from "./voiceToken.ts";
import * as officeMedia from "./officeMediaSession.ts";
import type { VoiceTarget } from "./voiceTarget.ts";

const FLUSH_MICROTASK_COUNT = 40;
const EXPECTED_RETRY_MULTIPLIER = 2;
const HTTP_FORBIDDEN_STATUS = 403;
const HTTP_UNAUTHORIZED_STATUS = 401;
const target: VoiceTarget = { kind: "meeting", id: "A", officeId: "office", sessionKey: "session" };
function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
class FakeRoom implements VoiceRoom {
  private handlers = new Map<keyof RoomEventCallbacks, unknown>();
  connection = deferred();
  reset = deferred();
  disconnectCount = 0;
  disconnectStopTracks: boolean[] = [];
  teardown: Promise<void> = Promise.resolve();
  microphone: boolean[] = [];
  publishedTracks: unknown[] = [];
  remoteParticipants = new Map<string, any>();
  localParticipant: any = {
    audioTrackPublications: new Map(),
    videoTrackPublications: new Map(),
    publishTrack: async (track: unknown) => { this.publishedTracks.push(track); return undefined; },
    unpublishTrack: async (track: unknown) => {
      for (const publications of [this.localParticipant.audioTrackPublications, this.localParticipant.videoTrackPublications]) {
        for (const [key, publication] of publications) if (publication.track === track) publications.delete(key);
      }
      return undefined;
    },
    setMicrophoneEnabled: async (enabled: boolean) => { this.microphone.push(enabled); await this.reset.promise; return undefined; },
    isCameraEnabled: false,
    isScreenShareEnabled: false,
    setCameraEnabled: async () => { this.localParticipant.isCameraEnabled = false; return undefined; },
    setScreenShareEnabled: async () => undefined,
  };
  on<E extends keyof RoomEventCallbacks>(event: E, listener: RoomEventCallbacks[E]): this { this.handlers.set(event, listener); return this; }
  off<E extends keyof RoomEventCallbacks>(event: E, listener: RoomEventCallbacks[E]): this { if (this.handlers.get(event) === listener) this.handlers.delete(event); return this; }
  disconnectedHandler() { return this.handlers.get(RoomEvent.Disconnected) as RoomEventCallbacks[RoomEvent.Disconnected]; }
  emitDisconnected(reason = DisconnectReason.UNKNOWN_REASON) { (this.handlers.get(RoomEvent.Disconnected) as RoomEventCallbacks[RoomEvent.Disconnected])?.(reason); }
  emitLocalTrackUnpublished(publication: any) { (this.handlers.get(RoomEvent.LocalTrackUnpublished) as RoomEventCallbacks[RoomEvent.LocalTrackUnpublished])?.(publication, this.localParticipant); }
  emitLocalTrackPublished(publication: any) { (this.handlers.get(RoomEvent.LocalTrackPublished) as RoomEventCallbacks[RoomEvent.LocalTrackPublished])?.(publication, this.localParticipant); }
  emitTrackPublished(publication: any) { (this.handlers.get(RoomEvent.TrackPublished) as RoomEventCallbacks[RoomEvent.TrackPublished])?.(publication, {} as never); }
  emitParticipantConnected() { (this.handlers.get(RoomEvent.ParticipantConnected) as RoomEventCallbacks[RoomEvent.ParticipantConnected])?.({} as never); }
  emitTrackMuted(publication: any, participant: any = this.localParticipant) { (this.handlers.get(RoomEvent.TrackMuted) as RoomEventCallbacks[RoomEvent.TrackMuted])?.(publication, participant); }
  emitReconnecting() { (this.handlers.get(RoomEvent.Reconnecting) as RoomEventCallbacks[RoomEvent.Reconnecting])?.(); }
  emitSignalConnected() { (this.handlers.get(RoomEvent.SignalConnected) as RoomEventCallbacks[RoomEvent.SignalConnected])?.(); }
  connect = async () => this.connection.promise;
  disconnect = async (stopTracks = true) => { this.disconnectCount++; this.disconnectStopTracks.push(stopTracks); this.connection.reject(ConnectionError.cancelled("SDK cancellation")); await this.teardown; };
  ready() { this.connection.resolve(); this.reset.resolve(); }
}
function adapter(room: FakeRoom): VoiceRoomAdapter<FakeRoom> {
  return {
    room, events: RoomEvent,
    disconnectError: reason => reason === DisconnectReason.CLIENT_INITIATED
      ? ConnectionError.cancelled("Voice disconnected.")
      : ConnectionError.leaveRequest("Voice disconnected.", reason ?? DisconnectReason.UNKNOWN_REASON),
    authorizationDenied: error => error instanceof ConnectionError
      && (error.status === HTTP_UNAUTHORIZED_STATUS || error.status === HTTP_FORBIDDEN_STATUS),
  };
}
async function flush() { for (let index = 0; index < FLUSH_MICROTASK_COUNT; index++) await Promise.resolve(); }
function fixture(createSession = (dependencies: ConstructorParameters<typeof VoiceRoomSession<FakeRoom>>[0], listener: ConstructorParameters<typeof VoiceRoomSession<FakeRoom>>[1]) => new VoiceRoomSession(dependencies, listener)) {
  const rooms: FakeRoom[] = [];
  const states: VoiceSessionState[] = [];
  const tokens: string[] = [];
  const notices: string[] = [];
  const stoppedDevices: (string | undefined)[] = [];
  const timers: Array<{ callback: () => void; delay: number }> = [];
  const messages: string[] = [];
  let tokenError: Error | null = null;
  const session = createSession({
    createRoom: async () => { const room = new FakeRoom(); rooms.push(room); return adapter(room); },
    fetchToken: async (_target, signal) => {
      if (tokenError) throw tokenError;
      if (signal.aborted) throw new Error("Aborted fixture token");
      const token = `token-${tokens.length}`; tokens.push(token); return { url: "wss://fixture", token };
    },
    schedule: (callback, delay) => { const timer = { callback, delay }; timers.push(timer); return () => { const index = timers.indexOf(timer); if (index >= 0) timers.splice(index, 1); }; },
    random: () => 0.5,
  }, { stateChanged: state => states.push(state), mediaStopped: () => notices.push("stopped"), notice: (message, stopped) => { messages.push(message); stoppedDevices.push(stopped); } });
  return { session, rooms, states, tokens, timers, notices, messages, stoppedDevices, setTokenError: (error: Error | null) => { tokenError = error; } };
}
async function join(f: ReturnType<typeof fixture>) { f.session.setTarget(target); await flush(); f.rooms[0]!.ready(); await flush(); }

test("regression: meeting A→B joins B and disconnects A first", async () => {
  const f = fixture(); await join(f); f.session.setTarget({ ...target, id: "B" }); await flush();
  assert.equal(f.rooms[0]!.disconnectCount, 1); assert.equal(f.rooms.length, 2);
  f.rooms[1]!.ready(); await flush(); assert.equal(f.states.at(-1)?.target?.id, "B"); assert.equal(f.states.at(-1)?.connected, true);
});

function remoteAudio() {
  const publication = { isDesired: false, subscribed: 0, setSubscribed(value: boolean) { this.isDesired = value; if (value) this.subscribed += 1; } };
  return { publication, participant: { audioTrackPublications: new Map([["TR_audio", publication]]) } };
}
test("regression: joining a room subscribes to audio published before this client connected", async () => {
  const f = fixture(); f.session.setTarget(target); await flush();
  const early = remoteAudio(); f.rooms[0]!.remoteParticipants.set("early", early.participant);
  f.rooms[0]!.ready(); await flush();
  assert.equal(early.publication.subscribed, 1);
  const late = remoteAudio(); f.rooms[0]!.remoteParticipants.set("late", late.participant);
  f.rooms[0]!.emitParticipantConnected();
  assert.equal(late.publication.subscribed, 1);
  assert.equal(early.publication.subscribed, 1);
});

test("a person who returns to the same place gets voice back although a ticket was refused meanwhile", async () => {
  const f = fixture(); await join(f); f.session.recover(); await flush(); assert.equal(f.rooms.length, 1, "a working conversation is left alone");
  f.setTokenError(new VoiceTokenError("denied", HTTP_FORBIDDEN_STATUS)); f.rooms[0]!.emitDisconnected(DisconnectReason.PARTICIPANT_REMOVED); f.timers.shift()!.callback(); await flush();
  assert.equal(f.timers.length, 0, "a refusal is final for this place"); f.setTokenError(null);
  f.session.setTarget(target); await flush(); assert.equal(f.rooms.length, 1);
  f.session.recover(); await flush(); f.rooms[1]!.ready(); await flush();
  assert.equal(f.states.at(-1)?.connected, true);
});
test("a session that shows video subscribes to pictures published before and after it joined; the office view does not", async () => {
  for (const subscribeToVideo of [true, false]) {
    const f = fixture((dependencies, listener) => new VoiceRoomSession({ ...dependencies, subscribeToVideo }, listener));
    f.session.setTarget({ ...target, kind: "spotlight" }); await flush();
    const early = remoteAudio(); f.rooms[0]!.remoteParticipants.set("early", { audioTrackPublications: new Map(), videoTrackPublications: early.participant.audioTrackPublications });
    f.rooms[0]!.ready(); await flush();
    const late = { ...remoteAudio().publication, kind: "video" }; f.rooms[0]!.emitTrackPublished(late);
    assert.deepEqual([early.publication.isDesired, late.isDesired], [subscribeToVideo, subscribeToVideo]);
  }
});
test("a spotlight speaker keeps camera and screen when the spotlight moves to a new room", async () => {
  const f = fixture(); const spotlight: VoiceTarget = { ...target, kind: "spotlight", id: "epoch-1" };
  f.session.setTarget(spotlight); await flush(); f.rooms[0]!.ready(); await flush();
  const track = { kind: "video", mediaStreamTrack: { readyState: "live" }, stop() { throw new Error("the screen share was stopped"); } };
  f.rooms[0]!.localParticipant.videoTrackPublications.set("screen", { track, source: "screen_share", isMuted: false });
  f.session.setTarget({ ...spotlight, id: "epoch-2" }); await flush(); f.rooms[1]!.ready(); await flush();
  assert.deepEqual(f.rooms[1]!.publishedTracks, [track]);
});
test("a session that starts with the microphone wanted asks for it once and stays connected when that fails", async () => {
  const f = fixture((dependencies, listener) => new VoiceRoomSession({ ...dependencies, initialMuted: false }, listener));
  f.session.setTarget({ ...target, kind: "spotlight" }); await flush();
  let attempts = 0;
  f.rooms[0]!.localParticipant.setMicrophoneEnabled = async (enabled: boolean) => { if (enabled) { attempts++; throw new DOMException("no", "NotAllowedError"); } };
  f.rooms[0]!.ready(); await flush();
  assert.equal(attempts, 1); assert.equal(f.states.at(-1)?.connected, true); assert.equal(f.states.at(-1)?.muted, true); assert.ok(f.states.at(-1)?.error?.message);
});

test("proximity group rotation republishes active local media without stopping captured tracks", async () => {
  const f = fixture();
  const firstTarget: VoiceTarget = { ...target, kind: "proximity", id: "group-a" };
  f.session.setTarget(firstTarget); await flush(); f.rooms[0]!.ready(); await flush();
  const track = { kind: "video", mediaStreamTrack: { readyState: "live" }, stop() { throw new Error("retained track was stopped"); } };
  f.rooms[0]!.localParticipant.videoTrackPublications.set("screen", { track, source: "screen_share", isMuted: false });
  f.session.setTarget({ ...firstTarget, id: "group-b" }); await flush();
  assert.deepEqual(f.rooms[0]!.disconnectStopTracks, [false]);
  assert.equal(f.notices.length, 0);
  f.rooms[1]!.ready(); await flush();
  assert.deepEqual(f.rooms[1]!.publishedTracks, [track]);
  assert.equal(f.states.at(-1)?.connected, true);
});
test("server removal during proximity rotation preserves tracks until the new group joins", async () => {
  const f = fixture();
  const firstTarget: VoiceTarget = { ...target, kind: "proximity", id: "group-a" };
  f.session.setTarget(firstTarget); await flush(); f.rooms[0]!.ready(); await flush();
  let stopped = false;
  const track = { kind: "video", mediaStreamTrack: { readyState: "live" }, stop() { stopped = true; } };
  const publication = { track, source: "screen_share", isMuted: false };
  f.rooms[0]!.localParticipant.videoTrackPublications.set("screen", publication);
  f.rooms[0]!.localParticipant.videoTrackPublications.delete("screen");
  f.rooms[0]!.emitLocalTrackUnpublished(publication);
  f.rooms[0]!.emitDisconnected(); await flush();
  f.session.setTarget({ ...firstTarget, id: "group-b" }); await flush();
  f.rooms[1]!.ready(); await flush();
  assert.equal(stopped, false);
  assert.deepEqual(f.rooms[1]!.publishedTracks, [track]);
  assert.deepEqual(f.notices, []);
});
test("regression: owned connect cancellation never sets error", async () => {
  const f = fixture(); f.session.setTarget(target); await flush(); f.session.leave(); await flush();
  assert.ok(f.states.every(state => state.error === null)); assert.equal(f.states.at(-1)?.connected, false);
});
test("regression: unexpected disconnect recovers using a fresh token", async () => {
  const f = fixture(); await join(f); f.rooms[0]!.emitDisconnected(); await flush();
  f.timers.shift()!.callback(); await flush(); f.rooms[1]!.ready(); await flush();
  assert.equal(f.tokens.length, 2); assert.notEqual(f.tokens[0], f.tokens[1]); assert.equal(f.states.at(-1)?.connected, true);
});
test("regression: leave during reset cannot mark a dead room connected", async () => {
  const f = fixture(); f.session.setTarget(target); await flush(); f.rooms[0]!.connection.resolve(); await flush(); f.session.leave(); f.rooms[0]!.reset.resolve(); await flush();
  assert.equal(f.states.at(-1)?.connected, false);
});
test("regression: old room disconnect cannot clear a newer room", async () => {
  const f = fixture(); await join(f); const oldHandler = f.rooms[0]!.disconnectedHandler(); f.session.setTarget({ ...target, id: "B" }); await flush(); f.rooms[1]!.ready(); await flush(); oldHandler(DisconnectReason.UNKNOWN_REASON); await flush();
  assert.equal(f.states.at(-1)?.connected, true); assert.equal(f.states.at(-1)?.target?.id, "B");
});
test("preservation: pause leaves all rooms, identical targets coalesce", async () => {
  const f = fixture(); await join(f); f.session.setTarget({ ...target }); await flush(); assert.equal(f.rooms.length, 1);
  f.session.setTarget(null); await flush(); assert.equal(f.rooms[0]!.disconnectCount, 1); assert.equal(f.states.at(-1)?.connected, false);
});
test("preservation: 403 reports status and never retries", async () => {
  const f = fixture(); f.setTokenError(new VoiceTokenError("Denied", HTTP_FORBIDDEN_STATUS)); f.session.setTarget(target); await flush();
  assert.equal(f.timers.length, 0); const error = f.states.at(-1)?.error; assert.ok(error instanceof VoiceTokenError); assert.equal(error.status, HTTP_FORBIDDEN_STATUS);
});
test("preservation: stale private/proximity token responses are ignored", async () => {
  for (const kind of ["private", "proximity"] as const) {
    const pending = deferred(); let roomCount = 0;
    const session = new VoiceRoomSession({ createRoom: async () => { roomCount++; return adapter(new FakeRoom()); }, fetchToken: async () => { await pending.promise; return { url: "url", token: "token" }; } }, { stateChanged() {} });
    session.setTarget({ ...target, kind }); await flush(); session.leave(); pending.resolve(); await flush(); assert.equal(roomCount, 0);
  }
});
test("exponential delay is capped and retrying goes on; manual reconnect resets", async () => {
  const f = fixture(); f.setTokenError(ConnectionError.timeout("Unavailable")); f.session.setTarget(target); await flush();
  for (let attempt = 0; attempt < VOICE_MEDIA_RELEASE_ATTEMPTS; attempt++) {
    const timer = f.timers.shift()!;
    assert.equal(timer.delay, Math.min(VOICE_RETRY_BASE_MS * EXPECTED_RETRY_MULTIPLIER ** attempt, VOICE_RETRY_MAX_DELAY_MS)); timer.callback(); await flush();
  }
  assert.equal(f.timers.length, 1); assert.equal(f.timers[0]!.delay, VOICE_RETRY_MAX_DELAY_MS); assert.equal(f.states.at(-1)?.reconnecting, true);
  f.session.reconnect(); await flush(); assert.equal(f.timers.length, 1); assert.equal(f.timers[0]!.delay, VOICE_RETRY_BASE_MS);
});
test("suspend cancels retries; resume requires a freshly resolved target", async () => {
  const f = fixture(); await join(f); f.rooms[0]!.emitDisconnected(); await flush(); f.session.suspend(); await flush(); assert.equal(f.timers.length, 0);
  f.session.setTarget(target); await flush(); assert.equal(f.rooms.length, 1); f.session.resume({ ...target, id: "B" }); await flush(); assert.equal(f.rooms.length, 2);
  f.session.dispose(); f.session.resume(target); await flush(); assert.equal(f.rooms.length, 2);
});
test("while the library builds the room new nobody is heard, and after its time is up the session joins by itself", async () => {
  const f = fixture(); await join(f); f.rooms[0]!.emitReconnecting(); await flush();
  assert.deepEqual([f.states.at(-1)?.connected, f.states.at(-1)?.reconnecting, f.rooms[0]!.disconnectCount], [false, true, 0]);
  assert.deepEqual(f.timers.map(timer => timer.delay), [VOICE_LIBRARY_REJOIN_LIMIT_MS]); f.timers.shift()!.callback(); await flush();
  assert.equal(f.rooms[0]!.disconnectCount, 1); assert.ok(f.timers[0]!.delay <= VOICE_REPAIR_SPREAD_MS, "without the usual wait"); f.timers.shift()!.callback(); await flush(); f.rooms[1]!.ready(); await flush();
  assert.deepEqual([f.states.at(-1)?.connected, f.states.at(-1)?.problem], [true, null]);
});
for (const [name, unpublish] of [["fails", async () => { throw new Error("negotiation timed out"); }], ["never answers", () => new Promise<void>(() => {})]] as const) test(`on a dead line, where taking the microphone out ${name}, the old room is left and the new one joined`, async () => {
  const f = fixture(); await join(f); f.rooms[0]!.localParticipant.unpublishTrack = unpublish; await f.session.setMuted(false);
  const track = { kind: "audio", mediaStreamTrack: { readyState: "live" }, stop() { throw new Error("the microphone was stopped"); } };
  f.rooms[0]!.localParticipant.audioTrackPublications.set("mic", { track, source: "microphone", isMuted: false });
  f.session.suspend("realtime"); await flush(); f.session.resume(target, "realtime"); await flush();
  assert.deepEqual(f.rooms[0]!.disconnectStopTracks, [false]); assert.equal(f.rooms.length, 2); f.rooms[1]!.ready(); await flush();
  assert.deepEqual(f.rooms[1]!.publishedTracks, [track], "the same microphone goes on");
});
test("a ticket request that hangs is given up and asked again", async () => {
  const timers: { callback: () => void; delay: number }[] = []; let asked = 0;
  const session = new VoiceRoomSession({ createRoom: async () => adapter(new FakeRoom()), random: () => 0.5, fetchToken: (_target, signal) => { asked++; return new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))); },
    schedule: (callback, delay) => { const timer = { callback, delay }; timers.push(timer); return () => { const index = timers.indexOf(timer); if (index >= 0) timers.splice(index, 1); }; } }, { stateChanged() {} });
  session.setTarget(target); await flush(); assert.equal(timers[0]!.delay, VOICE_TICKET_LIMIT_MS); timers.shift()!.callback(); await flush(); timers.shift()!.callback(); await flush(); assert.equal(asked, 2); await session.dispose();
});
test("the session says why there is no voice: the network blocks it, or the voice server does not answer", async () => {
  const pathTimedOut = ConnectionError.internal("could not establish pc connection"); const states: VoiceSessionState[] = []; const rooms: FakeRoom[] = []; const everyServer: boolean[] = []; const timers: (() => void)[] = [];
  const session = new VoiceRoomSession({ createRoom: async every => { everyServer.push(every); const room = new FakeRoom(); rooms.push(room); return { ...adapter(room), pathTimedOut: error => error === pathTimedOut }; }, fetchToken: async () => ({ url: "wss://fixture", token: "t" }),
    schedule: callback => { timers.push(callback); return () => { const index = timers.indexOf(callback); if (index >= 0) timers.splice(index, 1); }; } }, { stateChanged: state => states.push(state) });
  session.setTarget(target); await flush(); assert.equal(states.at(-1)?.problem, null);
  // The library announces the end of the room first and gives the reason afterwards.
  rooms[0]!.emitSignalConnected(); rooms[0]!.emitDisconnected(DisconnectReason.UNKNOWN_REASON); rooms[0]!.connection.reject(pathTimedOut); await flush(); assert.equal(states.at(-1)?.problem, "blocked");
  timers.pop()!(); await flush(); assert.equal(states.at(-1)?.problem, "blocked", "it stays while the next try runs"); rooms[1]!.connection.reject(new Error("refused")); await flush(); assert.equal(states.at(-1)?.problem, "noAnswer");
  timers.pop()!(); await flush(); rooms[2]!.ready(); await flush(); assert.deepEqual([states.at(-1)?.connected, states.at(-1)?.problem], [true, null]);
  assert.deepEqual(everyServer, [false, true, true], "once the way did not open, later tries may ask every server"); await session.dispose();
});
test("mute intent is kept across a switch; controls during join are queued", async () => {
  const f = fixture(); await join(f); await f.session.setMuted(false); f.session.setTarget({ ...target, id: "B" }); await flush(); f.rooms[1]!.ready(); await flush();
  assert.equal(f.rooms[1]!.microphone.at(-1), true); assert.equal(f.states.at(-1)?.muted, false);
  f.session.setTarget({ ...target, id: "C" }); await flush(); const control = f.session.setMuted(true); f.rooms[2]!.ready(); await control; await flush(); assert.equal(f.states.at(-1)?.muted, true);
});
test("current SDK cancellation is reported and retried", async () => {
  const f = fixture(); f.session.setTarget(target); await flush(); f.rooms[0]!.connection.reject(ConnectionError.cancelled("Not owned")); await flush();
  assert.equal(f.states.at(-1)?.error, null); assert.equal(f.timers.length, 1);
  for (let attempt = 0; attempt < VOICE_MEDIA_RELEASE_ATTEMPTS; attempt++) {
    f.timers.shift()!.callback(); await flush();
    f.rooms.at(-1)!.connection.reject(ConnectionError.cancelled("Not owned")); await flush();
  }
  assert.equal(f.states.at(-1)?.error, null); assert.equal(f.states.at(-1)?.reconnecting, true); assert.equal(f.timers.length, 1);
});

test("serial teardown prevents overlapping rooms even across multiple targets", async () => {
  const f = fixture(); await join(f); const teardown = deferred(); f.rooms[0]!.teardown = teardown.promise;
  f.session.setTarget({ ...target, id: "B" }); f.session.setTarget({ ...target, id: "C" }); await flush(); assert.equal(f.rooms.length, 1);
  teardown.resolve(); await flush(); assert.equal(f.rooms.length, 2); f.rooms[1]!.ready(); await flush(); assert.equal(f.states.at(-1)?.target?.id, "C");
});
test("stale control completion never changes mute intent of a newer generation", async () => {
  const f = fixture(); await join(f); const control = deferred(); f.rooms[0]!.reset = control;
  const muting = f.session.setMuted(false); await flush(); f.session.setTarget({ ...target, id: "B" }); await flush(); f.rooms[1]!.ready(); await flush(); control.resolve(); await muting; await flush();
  assert.equal(f.states.at(-1)?.muted, true); assert.equal(f.rooms[1]!.microphone.at(-1), false);
});

test("a pending control in an old room cannot block controls in a new room", async () => {
  const f = fixture();
  await join(f);
  const permission = deferred();
  const oldControl = f.session.control(async () => permission.promise);
  await flush();

  f.session.setTarget({ ...target, id: "B" });
  await flush();
  f.rooms[1]!.ready();
  await flush();
  const newControl = f.session.setMuted(false);
  await flush();

  try {
    assert.equal(f.rooms[1]!.microphone.at(-1), true);
    assert.equal(f.states.at(-1)?.muted, false);
  } finally {
    permission.resolve();
    await oldControl;
    await newControl;
    await f.session.dispose();
  }
});

test("an old control finishing cannot release a newer room's control queue", async () => {
  const f = fixture();
  await join(f);
  const oldPermission = deferred();
  const oldControl = f.session.control(async () => oldPermission.promise);
  await flush();
  f.session.setTarget({ ...target, id: "B" });
  await flush();
  f.rooms[1]!.ready();
  await flush();

  const newPermission = deferred();
  let secondControlRan = false;
  const firstControl = f.session.control(async () => newPermission.promise);
  await flush();
  oldPermission.resolve();
  await oldControl;
  const secondControl = f.session.control(async () => { secondControlRan = true; });
  await flush();

  try {
    assert.equal(secondControlRan, false);
  } finally {
    newPermission.resolve();
    await firstControl;
    await secondControl;
    await f.session.dispose();
  }
  assert.equal(secondControlRan, true);
});
test("401 stops the generation; a new authoritative target gets a fresh attempt", async () => {
  const f = fixture(); f.setTokenError(new VoiceTokenError("Expired", HTTP_UNAUTHORIZED_STATUS)); f.session.setTarget(target); await flush(); assert.equal(f.timers.length, 0);
  f.session.setTarget({ ...target, id: "B" }); await flush(); assert.equal(f.states.at(-1)?.target?.id, "B"); assert.equal(f.timers.length, 0);
});
test("an ended sign-in shows the microphone as off; a refusal for one room keeps the person's choice", async () => {
  for (const [status, muted] of [[HTTP_UNAUTHORIZED_STATUS, true], [HTTP_FORBIDDEN_STATUS, false]] as const) {
    const f = fixture(); await join(f); await f.session.setMuted(false);
    assert.equal(f.states.at(-1)?.muted, false);
    f.setTokenError(new VoiceTokenError("Refused", status)); f.session.setTarget({ ...target, id: "B" }); await flush();
    assert.deepEqual([f.states.at(-1)?.connected, f.states.at(-1)?.muted, f.timers.length], [false, muted, 0]);
    await f.session.dispose();
  }
});
test("browser and realtime suspensions must both resume before joining", async () => {
  const f = fixture(); await join(f); f.session.suspend("browser"); f.session.suspend("realtime"); f.session.resume(target, "browser"); await flush(); assert.equal(f.rooms.length, 1);
  f.session.resume(target, "realtime"); await flush(); assert.equal(f.rooms.length, 2);
});
test("SDK client-initiated disconnect on the current room is reported", async () => {
  const f = fixture(); await join(f); f.rooms[0]!.emitDisconnected(DisconnectReason.CLIENT_INITIATED); await flush();
  assert.equal(f.states.at(-1)?.error, null); assert.equal(f.timers.length, 1);
  for (let attempt = 0; attempt < VOICE_MEDIA_RELEASE_ATTEMPTS; attempt++) {
    f.timers.shift()!.callback(); await flush();
    f.rooms.at(-1)!.emitDisconnected(DisconnectReason.CLIENT_INITIATED); await flush();
  }
  assert.equal(f.states.at(-1)?.reconnecting, true); assert.equal(f.timers.length, 1);
});
test("fetch/connect/disconnect failures share one growing delay within one outage", async () => {
  const f = fixture(); await join(f); f.rooms[0]!.emitDisconnected(); await flush();
  f.timers.shift()!.callback(); await flush(); f.rooms[1]!.connection.reject(ConnectionError.timeout("Connect failed")); await flush();
  f.setTokenError(ConnectionError.timeout("Fetch failed"));
  for (let attempt = 2; attempt <= VOICE_MEDIA_RELEASE_ATTEMPTS; attempt++) { f.timers.shift()!.callback(); await flush(); }
  assert.equal(f.timers[0]!.delay, VOICE_RETRY_MAX_DELAY_MS); assert.equal(f.states.at(-1)?.reconnecting, true);
});
test("a replacement controller waits for disposal teardown and keeps microphone intent", async () => {
  const f = fixture(); await join(f); await f.session.setMuted(false); const teardown = deferred(); f.rooms[0]!.teardown = teardown.promise;
  const disposed = f.session.dispose(); const rooms: FakeRoom[] = [];
  const replacement = new VoiceRoomSession({
    createRoom: async () => { const room = new FakeRoom(); rooms.push(room); return adapter(room); },
    fetchToken: async () => ({ url: "url", token: "fresh" }),
    initialMuted: false, previousTeardown: disposed,
  }, { stateChanged() {} });
  replacement.setTarget({ ...target, sessionKey: "new-session" }); await flush(); assert.equal(rooms.length, 0);
  teardown.resolve(); await flush(); assert.equal(rooms.length, 1); rooms[0]!.ready(); await flush(); assert.equal(rooms[0]!.microphone.at(-1), true);
});

function liveVideoTrack(onStop: () => void = () => {}) {
  return { kind: "video", mediaStreamTrack: { readyState: "live" }, stop: onStop };
}
async function joinWithScreenShare(f: ReturnType<typeof fixture>, stopped: { value: boolean }) {
  await join(f);
  const track = liveVideoTrack(() => { stopped.value = true; });
  const publication = { track, source: "screen_share", isMuted: false };
  f.rooms[0]!.localParticipant.videoTrackPublications.set("screen", publication);
  return { track, publication };
}
for (const kind of ["meeting", "private"] as const) {
  test(`${kind}: an unexpected disconnect keeps camera/screen and republishes them on recovery`, async () => {
    const f = fixture(); const stopped = { value: false };
    f.session.setTarget({ ...target, kind }); await flush(); f.rooms[0]!.ready(); await flush();
    const track = liveVideoTrack(() => { stopped.value = true; });
    const publication = { track, source: "screen_share", isMuted: false };
    f.rooms[0]!.localParticipant.videoTrackPublications.set("screen", publication);
    f.rooms[0]!.localParticipant.videoTrackPublications.delete("screen");
    f.rooms[0]!.emitLocalTrackUnpublished(publication);
    f.rooms[0]!.emitDisconnected(); await flush();
    assert.deepEqual(f.notices, []); assert.equal(stopped.value, false);
    f.timers.shift()!.callback(); await flush(); f.rooms[1]!.ready(); await flush();
    assert.deepEqual(f.rooms[1]!.publishedTracks, [track]);
    assert.equal(f.states.at(-1)?.connected, true);
  });
}
test("suspend then resume of the same target keeps and republishes camera/screen", async () => {
  const f = fixture(); const stopped = { value: false }; const { track } = await joinWithScreenShare(f, stopped);
  f.session.suspend("browser"); await flush();
  assert.deepEqual(f.notices, []); assert.equal(stopped.value, false);
  f.session.resume(target, "browser"); await flush(); f.rooms[1]!.ready(); await flush();
  assert.deepEqual(f.rooms[1]!.publishedTracks, [track]);
});
test("resume into a different target stops held camera/screen with a target-changed reason", async () => {
  const reasons: Array<string | undefined> = []; const stopped = { value: false };
  const f = fixture((dependencies, listener) => new VoiceRoomSession(dependencies, { ...listener, mediaStopped: reason => reasons.push(reason) }));
  await joinWithScreenShare(f, stopped);
  f.session.suspend("browser"); await flush();
  f.session.resume({ ...target, id: "B" }, "browser"); await flush();
  assert.equal(stopped.value, true); assert.deepEqual(reasons, ["target-changed"]);
});
function reasonFixture() {
  const reasons: Array<string | undefined> = []; const stopped = { value: false };
  const f = fixture((dependencies, listener) => new VoiceRoomSession(dependencies, { ...listener, mediaStopped: reason => reasons.push(reason) }));
  return { f, reasons, stopped };
}
test("a transient null target keeps camera/screen for the same zone even when the conversation generation changes", async () => {
  const { f, reasons, stopped } = reasonFixture(); const { track } = await joinWithScreenShare(f, stopped);
  f.session.setTarget(null); await flush();
  assert.deepEqual(reasons, []); assert.equal(stopped.value, false); assert.equal(f.timers.at(-1)?.delay, VOICE_MEDIA_HOLD_MS);
  f.session.setTarget({ ...target, conversationId: "next", conversationGeneration: 2 }); await flush(); f.rooms[1]!.ready(); await flush();
  assert.deepEqual(f.rooms[1]!.publishedTracks, [track]); assert.deepEqual(reasons, []); assert.equal(f.timers.length, 0);
});
test("realtime resume with no target holds camera/screen until the same zone returns", async () => {
  const { f, reasons, stopped } = reasonFixture(); const { track } = await joinWithScreenShare(f, stopped);
  f.session.suspend("realtime"); await flush(); f.session.resume(null, "realtime"); await flush();
  assert.deepEqual(reasons, []); assert.equal(stopped.value, false);
  f.session.setTarget(target); await flush(); f.rooms[1]!.ready(); await flush();
  assert.deepEqual(f.rooms[1]!.publishedTracks, [track]);
});
test("camera/screen held on a null target is stopped when the hold lapses", async () => {
  const { f, reasons, stopped } = reasonFixture(); await joinWithScreenShare(f, stopped);
  f.session.setTarget(null); await flush(); f.timers.at(-1)!.callback(); await flush();
  assert.equal(stopped.value, true); assert.deepEqual(reasons, ["left"]);
});
test("a held camera/screen is stopped when the target returns as a different zone", async () => {
  const { f, reasons, stopped } = reasonFixture(); await joinWithScreenShare(f, stopped);
  f.session.setTarget(null); await flush(); f.session.setTarget({ ...target, id: "B" }); await flush();
  assert.equal(stopped.value, true); assert.deepEqual(reasons, ["target-changed"]);
});
test("suppressing media (availability or listen-only) stops camera/screen immediately", async () => {
  const { f, reasons, stopped } = reasonFixture(); await joinWithScreenShare(f, stopped); f.rooms[0]!.localParticipant.isCameraEnabled = true;
  f.session.suppressMedia(); await flush();
  assert.deepEqual(reasons, ["left"]); assert.equal(f.timers.length, 0);
});
test("explicitly returning to the same meeting asks for a new grant with mic and camera off", async () => {
  const f = fixture();
  await join(f);
  await f.session.setMuted(false);
  const first = f.rooms[0]!;
  first.localParticipant.isCameraEnabled = true;
  first.localParticipant.videoTrackPublications.set("camera", { source: "camera", track: liveVideoTrack(), isMuted: false });
  const mode = (choice: "off" | "join") => effectiveConversationMode(choice, "in-meeting", "meeting");
  applyConversationMediaIntent(f.session, null, mode("off"));
  assert.equal(f.session.microphoneWanted, false);
  applyConversationMediaIntent(f.session, target, mode("join"));
  await flush();
  assert.equal(f.tokens.length, 2);
  assert.deepEqual(first.disconnectStopTracks, [true]);
  const back = f.rooms[1]!;
  back.ready();
  await flush();
  assert.equal(f.states.at(-1)?.connected, true);
  assert.deepEqual(back.microphone, [false]);
  assert.deepEqual(back.publishedTracks, []);
  assert.equal(back.localParticipant.isCameraEnabled, false);
  await f.session.dispose();
});

test("moving to a different meeting stops camera/screen and says why", async () => {
  const reasons: Array<string | undefined> = []; const stopped = { value: false };
  const f = fixture((dependencies, listener) => new VoiceRoomSession(dependencies, { ...listener, mediaStopped: reason => reasons.push(reason) }));
  await joinWithScreenShare(f, stopped); f.rooms[0]!.localParticipant.isScreenShareEnabled = true;
  f.session.setTarget({ ...target, id: "B" }); await flush();
  assert.deepEqual(reasons, ["target-changed"]);
  assert.deepEqual(f.rooms[0]!.disconnectStopTracks, [true]);
});
test("held camera/screen is stopped and announced when recovery gives up", async () => {
  const reasons: Array<string | undefined> = []; const stopped = { value: false };
  const f = fixture((dependencies, listener) => new VoiceRoomSession(dependencies, { ...listener, mediaStopped: reason => reasons.push(reason) }));
  const { publication } = await joinWithScreenShare(f, stopped);
  f.rooms[0]!.localParticipant.videoTrackPublications.delete("screen");
  f.rooms[0]!.emitLocalTrackUnpublished(publication);
  f.setTokenError(new VoiceTokenError("forbidden", HTTP_FORBIDDEN_STATUS));
  f.rooms[0]!.emitDisconnected(); await flush(); f.timers.shift()!.callback(); await flush();
  assert.equal(stopped.value, true); assert.deepEqual(reasons, ["connection-lost"]);
});
test("a camera the user switched off is not announced as stopped", async () => {
  const reasons: Array<string | undefined> = []; const stopped = { value: false };
  const f = fixture((dependencies, listener) => new VoiceRoomSession(dependencies, { ...listener, mediaStopped: reason => reasons.push(reason) }));
  const { track, publication } = await joinWithScreenShare(f, stopped);
  f.rooms[0]!.emitLocalTrackUnpublished(publication);
  (track.mediaStreamTrack as { readyState: string }).readyState = "ended";
  f.session.setTarget({ ...target, id: "B" }); await flush();
  assert.deepEqual(reasons, []);
});
test("duplicate browser resume/pageshow events coalesce into one recovery", async () => {
  const f = fixture(); await join(f); f.session.suspend("browser"); f.session.resume(target, "browser"); await flush();
  f.rooms[1]!.ready(); await flush(); f.session.resume(target, "browser"); await flush();
  assert.equal(f.rooms.length, 2); assert.equal(f.rooms[1]!.disconnectCount, 0); assert.equal(f.states.at(-1)?.connected, true);
});

test("regression fix1: budget resets after a successful join", async () => {
  const f = fixture(); await join(f);
  f.rooms[0]!.emitDisconnected(); await flush();
  f.timers.shift()!.callback(); await flush(); f.rooms[1]!.ready(); await flush();
  f.rooms[1]!.emitDisconnected(); await flush();
  assert.equal(f.timers[0]!.delay, VOICE_RETRY_BASE_MS);
});
test("regression fix1: transient failures remain busy without publishing alerts", async () => {
  const f = fixture(); await join(f); f.rooms[0]!.emitDisconnected(); await flush();
  assert.ok(f.states.every(state => state.error === null));
  assert.equal(f.states.at(-1)?.busy, true);
  f.setTokenError(new VoiceTokenError("Denied", HTTP_FORBIDDEN_STATUS));
  f.timers.shift()!.callback(); await flush();
  assert.equal(f.timers.length, 0);
  assert.equal(f.states.at(-1)?.busy, false);
  assert.ok(f.states.at(-1)?.error instanceof VoiceTokenError);
});
test("regression fix1: rejected disconnect settles and permits a later manual join", async () => {
  const f = fixture(); await join(f);
  const teardown = deferred(); f.rooms[0]!.teardown = teardown.promise;
  f.session.leave(); teardown.reject(new Error("Disconnect failed")); await flush();
  const shown = f.states.at(-1)?.error;
  assert.deepEqual([shown?.message, (shown?.cause as Error).message], ["Could not connect to voice. Wait a moment, then try again.", "Disconnect failed"]);
  f.session.setTarget(target); await flush();
  assert.equal(f.rooms.length, 2);
  f.rooms[1]!.ready(); await flush();
  assert.equal(f.states.at(-1)?.connected, true);
});

test("lazy room creation invalidated during loading is torn down before the next join", async () => {
  const loading = deferred(); const teardown = deferred(); const stale = new FakeRoom();
  stale.teardown = teardown.promise;
  // An unconnected fake must not reject a connect promise nobody awaits.
  stale.connection.resolve();
  const rooms: FakeRoom[] = [];
  const session = new VoiceRoomSession({
    createRoom: async () => {
      if (!rooms.length) { rooms.push(stale); await loading.promise; return adapter(stale); }
      const room = new FakeRoom(); rooms.push(room); return adapter(room);
    },
    fetchToken: async () => ({ url: "url", token: "token" }),
  }, { stateChanged() {} });
  session.setTarget(target); await flush(); session.setTarget({ ...target, id: "B" });
  loading.resolve(); await flush(); assert.equal(stale.disconnectCount, 1); assert.equal(rooms.length, 1);
  teardown.resolve(); await flush(); assert.equal(rooms.length, 2); rooms[1]!.ready(); await flush();
  await session.dispose();
});
test("preservation: current stale-proximity token response clears busy without joining", async () => {
  const states: VoiceSessionState[] = []; let roomCount = 0;
  const session = new VoiceRoomSession({
    createRoom: async () => { roomCount++; return adapter(new FakeRoom()); },
    fetchToken: async () => null,
  }, { stateChanged: state => states.push(state) });
  session.setTarget({ ...target, kind: "proximity" }); await flush();
  assert.equal(roomCount, 0); assert.equal(states.at(-1)?.busy, false); assert.equal(states.at(-1)?.error, null);
});

test('a second spotlight session keeps its room and microphone during zone transitions', async () => {
  const zone = fixture();
  const spotlight = fixture();
  zone.session.setTarget(target);
  spotlight.session.setTarget({ ...target, kind: 'spotlight', id: 'spotlight-epoch' });
  await flush();
  zone.rooms[0].ready(); spotlight.rooms[0].ready();
  await flush();
  await spotlight.session.setMuted(false);
  zone.session.setTarget({ ...target, id: 'meeting-b' });
  await flush();
  assert.equal(spotlight.rooms.length, 1);
  assert.equal(spotlight.rooms[0].disconnectCount, 0);
  assert.equal(spotlight.rooms[0].microphone.at(-1), true);
  assert.equal(spotlight.states.at(-1)?.connected, true);
  await zone.session.dispose(); await spotlight.session.dispose();
});

test("office media sessions isolate zone target changes from spotlight teardown", async () => {
  const zone = fixture(officeMedia.createOfficeMediaSession);
  const spotlight = fixture(officeMedia.createOfficeMediaSession);
  assert.notEqual(zone.session, spotlight.session);
  await join(zone);
  spotlight.session.setTarget({ ...target, kind: "spotlight", id: "epoch" });
  await flush();
  spotlight.rooms[0]!.ready();
  await flush();
  zone.session.setTarget({ ...target, id: "B" });
  await flush();
  assert.equal(spotlight.rooms[0]!.disconnectCount, 0);
  assert.equal(spotlight.states.at(-1)?.target?.id, "epoch");
  assert.equal(spotlight.states.at(-1)?.connected, true);
  assert.notEqual(zone.session, spotlight.session);
  await zone.session.dispose();
  await spotlight.session.dispose();
});

test("availability suppression clears microphone intent synchronously without an active target", async () => {
  const f = fixture((dependencies, listener) => new VoiceRoomSession({ ...dependencies, initialMuted: false }, listener));
  f.session.suppressMedia();
  assert.equal(f.states.at(-1)?.muted, true);
  await join(f);
  assert.deepEqual(f.rooms[0]!.microphone, [false]);
  f.session.reconnect();
  await flush();
  f.rooms[1]!.ready();
  await flush();
  assert.deepEqual(f.rooms[1]!.microphone, [false]);
  await f.session.setMuted(false);
  assert.equal(f.rooms[1]!.microphone.at(-1), true);
  await f.session.dispose();
});

test("availability suppression leaves active media and cancels queued microphone intent", async () => {
  const f = fixture();
  await join(f);
  await f.session.setMuted(false);
  f.session.setTarget({ ...target, id: "B" });
  const queuedUnmute = f.session.setMuted(false);
  f.session.suppressMedia();
  assert.equal(f.states.at(-1)?.muted, true);
  assert.equal(f.states.at(-1)?.target, null);
  await queuedUnmute;
  f.session.setTarget({ ...target, id: "C" });
  await flush();
  f.rooms.at(-1)!.ready();
  await flush();
  assert.deepEqual(f.rooms.at(-1)!.microphone, [false]);
  await f.session.dispose();
});

test("media control success clears a previous permission failure", async () => {
  const f = fixture();
  await join(f);
  const denied = new Error("Permission denied");
  denied.name = "NotAllowedError";
  await f.session.control(async () => { throw denied; });
  assert.equal(f.states.at(-1)?.error?.cause, denied);
  await f.session.control(async () => undefined);
  assert.equal(f.states.at(-1)?.error, null);
  await f.session.dispose();
});

test("media control permission guidance distinguishes camera from screen recording", async () => {
  const f = fixture();
  await join(f);
  for (const [source, expected] of [
    ["camera", /Camera access was denied.*browser permissions/],
    ["screen_share", /Screen sharing was cancelled or denied.*screen recording.*system settings/],
  ] as const) {
    const denied = new DOMException("Permission denied", "NotAllowedError");
    await f.session.control(async () => { throw denied; }, source);
    const error = f.states.at(-1)?.error;
    assert.match(error?.message ?? "", expected);
    assert.equal(error?.cause, denied);
  }
  const otherFailure = new Error("Device disconnected");
  await f.session.control(async () => { throw otherFailure; }, "camera");
  assert.match(f.states.at(-1)?.error?.message ?? "", /camera could not be switched/);
  assert.equal(f.states.at(-1)?.error?.cause, otherFailure);
  await f.session.dispose();
});

test("voice returns by itself after a long outage, without a click", async () => {
  const f = fixture(); await join(f); await f.session.setMuted(false);
  f.setTokenError(ConnectionError.timeout("Unavailable")); f.rooms[0]!.emitDisconnected(); await flush();
  let waitedMs = 0;
  while (waitedMs < 90_000) { const timer = f.timers.shift(); assert.ok(timer, `nothing is scheduled after ${waitedMs} ms`); waitedMs += timer.delay; timer.callback(); await flush(); }
  assert.equal(f.states.at(-1)?.connected, false); assert.equal(f.states.at(-1)?.reconnecting, true);
  f.setTokenError(null); f.timers.shift()!.callback(); await flush(); f.rooms.at(-1)!.ready(); await flush();
  assert.equal(f.states.at(-1)?.connected, true); assert.equal(f.states.at(-1)?.reconnecting, false);
  assert.deepEqual(f.rooms.at(-1)!.microphone, [true], "the microphone is on again, as the person left it");
});

test("a returning network retries at once instead of waiting for the next attempt", async () => {
  const f = fixture(); await join(f); f.session.retryNow(); await flush(); assert.equal(f.rooms.length, 1, "a healthy room is left alone");
  f.rooms[0]!.emitDisconnected(); await flush(); assert.equal(f.timers.length, 1);
  f.session.retryNow(); await flush();
  assert.equal(f.timers.length, 0); assert.equal(f.rooms.length, 2);
});

test("retry delays differ between people, within a known range", async () => {
  for (const [random, expected] of [[0, 0.7], [1, 1.3]] as const) {
    const f = fixture((dependencies, listener) => new VoiceRoomSession({ ...dependencies, random: () => random }, listener));
    await join(f); f.rooms[0]!.emitDisconnected(); await flush();
    assert.ok(Math.abs(f.timers[0]!.delay - VOICE_RETRY_BASE_MS * expected) < 0.001);
  }
});

test("a microphone that cannot start does not keep the person out of the room", async () => {
  const f = fixture((dependencies, listener) => new VoiceRoomSession({ ...dependencies, initialMuted: false }, listener));
  f.session.setTarget(target); await flush();
  f.rooms[0]!.localParticipant.setMicrophoneEnabled = async (enabled: boolean) => { if (enabled) throw new DOMException("", "NotAllowedError"); };
  f.rooms[0]!.ready(); await flush();
  assert.equal(f.states.at(-1)?.connected, true); assert.equal(f.states.at(-1)?.muted, true);
  assert.match(f.states.at(-1)?.error?.message ?? "", /Microphone access was denied/);
  assert.equal(f.timers.length, 0);
});

test("an unplugged saved microphone falls back to the default one and says so", async () => {
  const f = fixture(); await join(f); const asked: unknown[] = [];
  f.rooms[0]!.localParticipant.setMicrophoneEnabled = async (_enabled: boolean, options: any) => {
    asked.push(options.deviceId); if (!options.deviceId) throw new DOMException("", "OverconstrainedError");
  };
  await f.session.setMuted(false);
  assert.deepEqual(asked, [undefined, { ideal: "default" }]);
  assert.equal(f.states.at(-1)?.muted, false); assert.equal(f.states.at(-1)?.error, null);
  assert.deepEqual(f.messages, ["Your saved microphone is not connected. The default microphone is used instead."]);
});

test("no microphone at all gives a readable message instead of an empty one", async () => {
  const f = fixture(); await join(f);
  f.rooms[0]!.localParticipant.setMicrophoneEnabled = async () => { throw new DOMException("", "NotFoundError"); };
  await f.session.setMuted(false);
  assert.equal(f.states.at(-1)?.muted, true);
  assert.match(f.states.at(-1)?.error?.message ?? "", /No microphone was found/);
});

test("a person muted by a colleague sees the microphone as off and is told why", async () => {
  const f = fixture(); await join(f); await f.session.setMuted(false);
  const publication = { source: "microphone", track: undefined, isMuted: true };
  f.rooms[0]!.emitTrackMuted(publication, { identity: "somebody else" });
  assert.equal(f.states.at(-1)?.muted, false, "another person's mute changes nothing here");
  f.rooms[0]!.emitTrackMuted(publication);
  assert.equal(f.states.at(-1)?.muted, true);
  assert.deepEqual(f.messages, ["Your microphone was muted by a colleague."]); assert.deepEqual(f.stoppedDevices, [undefined]);
});

test("muting oneself is not blamed on a colleague, and a lost device is named as such", async () => {
  const f = fixture(); await join(f); await f.session.setMuted(false);
  const handlers = new Map<string, () => void>();
  const track = { on: (event: string, handler: () => void) => handlers.set(event, handler) };
  const publication = { source: "microphone", track, isMuted: true };
  const setMicrophone = f.rooms[0]!.localParticipant.setMicrophoneEnabled;
  f.rooms[0]!.localParticipant.setMicrophoneEnabled = async (enabled: boolean) => { await setMicrophone(enabled); if (!enabled) f.rooms[0]!.emitTrackMuted(publication); };
  await f.session.setMuted(true);
  assert.deepEqual(f.messages, []); assert.equal(f.states.at(-1)?.muted, true);
  await f.session.setMuted(false);
  f.rooms[0]!.emitLocalTrackPublished(publication); handlers.get("ended")!(); f.rooms[0]!.emitTrackMuted(publication);
  assert.deepEqual(f.messages, ["Your microphone stopped working. Check the device, then turn it on again."]); assert.deepEqual(f.stoppedDevices, ["microphone"], "so that the page asks the browser why");
});

/** A room where the microphone is on, with the track LiveKit would have. */
async function joinWithMicrophone(f: ReturnType<typeof fixture>) {
  await join(f); await f.session.setMuted(false);
  const track = { kind: "audio", mediaStreamTrack: { readyState: "live" }, muted: false, async mute() { this.muted = true; }, stop() { this.mediaStreamTrack.readyState = "ended"; } };
  f.rooms[0]!.localParticipant.audioTrackPublications.set("mic", { track, source: "microphone", isMuted: false });
  return track;
}
/** Does not wait for the answer, because there may be nobody to give one. */
async function switchOff(f: ReturnType<typeof fixture>) { void f.session.setMuted(true); await flush(); }
test("an open microphone comes back after an outage, but not when it was switched off meanwhile, however many attempts it takes", async () => {
  for (const switchedOff of [false, true]) {
    const f = fixture(); const track = await joinWithMicrophone(f);
    f.rooms[0]!.emitDisconnected(); await flush();
    if (switchedOff) { await switchOff(f); assert.equal(f.states.at(-1)?.muted, true, "seen at once"); assert.equal(track.mediaStreamTrack.readyState, "ended", "the device is released"); }
    f.timers.shift()!.callback(); await flush(); f.rooms[1]!.connection.reject(ConnectionError.timeout("Connect failed")); await flush();
    f.timers.shift()!.callback(); await flush(); f.rooms[2]!.ready(); await flush();
    assert.equal(f.states.at(-1)?.connected, true); assert.equal(f.states.at(-1)?.muted, switchedOff);
    assert.deepEqual(f.rooms.slice(1).flatMap(room => room.publishedTracks), switchedOff ? [] : [track]);
    assert.ok(f.rooms.slice(1).every(room => !room.microphone.includes(true)));
  }
});
test("switching the microphone off during a long outage holds although captured media was released meanwhile", async () => {
  const f = fixture(); await joinWithMicrophone(f); f.setTokenError(ConnectionError.timeout("Unavailable")); f.rooms[0]!.emitDisconnected(); await flush();
  for (let attempt = 0; attempt <= VOICE_MEDIA_RELEASE_ATTEMPTS; attempt++) { f.timers.shift()!.callback(); await flush(); }
  await switchOff(f); f.timers.shift()!.callback(); await flush();
  f.setTokenError(null); f.timers.shift()!.callback(); await flush(); f.rooms[1]!.ready(); await flush();
  assert.equal(f.states.at(-1)?.connected, true); assert.deepEqual(f.rooms[1]!.microphone, [false]);
});
test("switching the microphone off also holds while the office connection is gone", async () => {
  const f = fixture(); const track = await joinWithMicrophone(f);
  f.session.suspend("realtime"); await flush(); await switchOff(f); f.session.resume(target, "realtime"); await flush(); f.rooms[1]!.ready(); await flush();
  assert.equal(track.mediaStreamTrack.readyState, "ended"); assert.deepEqual(f.rooms[1]!.publishedTracks, []); assert.equal(f.states.at(-1)?.muted, true);
});
test("while LiveKit reconnects the same room the microphone goes off at once, not after the return", async () => {
  const f = fixture(); const track = await joinWithMicrophone(f); f.rooms[0]!.emitReconnecting();
  // A full reconnect takes the track out of the room and publishes the same one again.
  f.rooms[0]!.emitLocalTrackUnpublished({ track, source: "microphone", isMuted: false });
  await switchOff(f);
  assert.equal(track.muted, true); assert.equal(track.mediaStreamTrack.readyState, "live", "LiveKit is about to publish it, silent");
  assert.equal(f.rooms[0]!.microphone.at(-1), false); assert.equal(f.states.at(-1)?.muted, true);
});
test("a microphone switched off while it is still being switched on ends up off, in this room and in the next", async () => {
  for (const lost of [false, true]) {
    const f = fixture(); await join(f); const permission = deferred(); f.rooms[0]!.reset = permission;
    const on = f.session.setMuted(false); await flush(); const off = f.session.setMuted(true); await flush();
    if (lost) { f.rooms[0]!.localParticipant.audioTrackPublications.set("mic", { track: { stop() {}, mediaStreamTrack: { readyState: "live" } }, source: "microphone", isMuted: false }); f.rooms[0]!.emitDisconnected(); }
    permission.resolve(); await Promise.all([on, off]); await flush();
    assert.equal(f.rooms[0]!.microphone.at(-1), false); assert.equal(f.states.at(-1)?.muted, true); assert.deepEqual(f.messages, []);
    if (!lost) continue;
    f.timers.shift()!.callback(); await flush(); f.rooms[1]!.ready(); await flush();
    assert.deepEqual(f.rooms[1]!.publishedTracks, []); assert.deepEqual(f.rooms[1]!.microphone, [false]);
  }
});
test("switching the microphone off does not wait for a camera that is still starting", async () => {
  const f = fixture(); await joinWithMicrophone(f); const camera = deferred(); const starting = f.session.control(() => camera.promise, "camera"); await flush();
  void f.session.setMuted(true); await flush();
  assert.equal(f.rooms[0]!.microphone.at(-1), false); assert.equal(f.states.at(-1)?.muted, true);
  camera.resolve(); await starting; assert.equal(f.states.at(-1)?.muted, true);
});
test("a microphone that could not be switched off is shown as still on", async () => {
  const f = fixture(); await joinWithMicrophone(f); f.rooms[0]!.localParticipant.setMicrophoneEnabled = async () => { throw new Error("Device is busy"); };
  await switchOff(f);
  assert.equal(f.states.at(-1)?.muted, false); assert.equal(f.states.at(-1)?.error?.message, "Your microphone could not be switched. Everything else still works. Wait a moment, then try again.");
});
test("a status that switches voice off also ends media waiting for the same people to return", async () => {
  const { f, reasons, stopped } = reasonFixture(); await joinWithScreenShare(f, stopped);
  f.session.setTarget(null); await flush(); assert.equal(stopped.value, false);
  f.session.suppressMedia(); await flush();
  assert.equal(stopped.value, true); assert.deepEqual(reasons, ["left"]); assert.equal(f.timers.length, 0);
  f.session.setTarget(target); await flush(); f.rooms[1]!.ready(); await flush(); assert.deepEqual(f.rooms[1]!.publishedTracks, []);
});
test("a room that ends while joining, without any reason, is tried again too", async () => {
  const f = fixture(); f.session.setTarget(target); await flush(); f.rooms[0]!.emitDisconnected(DisconnectReason.SIGNAL_CLOSE); await flush();
  const index = f.timers.findIndex(timer => timer.delay === VOICE_FAILURE_REASON_LIMIT_MS && f.states.at(-1)?.problem === null); assert.ok(index >= 0, "the reason of the library is awaited first"); f.timers.splice(index, 1)[0]!.callback(); await flush(); assert.equal(f.states.at(-1)?.reconnecting, true);
});

test("a shared screen that somebody else owns is never kept, stopped or announced; camera and microphone are", async () => {
  const reasons: (string | undefined)[] = []; const f = fixture((dependencies, listener) => new VoiceRoomSession({ ...dependencies, screenElsewhere: true }, { ...listener, mediaStopped: reason => reasons.push(reason) })); await join(f);
  const stopped: string[] = []; const add = (source: string, kind: "audio" | "video") => { const publication = { source, isMuted: false, track: { kind, mediaStreamTrack: { readyState: "live" }, stop: () => stopped.push(source) } }; f.rooms[0]!.localParticipant[`${kind}TrackPublications`].set(source, publication); f.rooms[0]!.emitLocalTrackPublished(publication); };
  add("screen_share", "video"); add("screen_share_audio", "audio"); f.rooms[0]!.localParticipant.isScreenShareEnabled = true;
  f.session.leave(); await flush(); assert.deepEqual([stopped, reasons, f.rooms[0]!.disconnectStopTracks], [[], [], [false]]);
  f.session.setTarget(target); await flush(); f.rooms[1]!.ready(); await flush();
  assert.deepEqual(f.rooms[1]!.publishedTracks, [], "it is not published twice");
});
test("leaving for good still stops the camera and the microphone when the screen is owned elsewhere", async () => {
  const f = fixture((dependencies, listener) => new VoiceRoomSession({ ...dependencies, screenElsewhere: true }, listener)); await join(f); const stopped: string[] = [];
  for (const [source, kind] of [["camera", "video"], ["microphone", "audio"], ["screen_share", "video"]] as const) f.rooms[0]!.localParticipant[`${kind}TrackPublications`].set(source, { source, isMuted: false, track: { kind, mediaStreamTrack: { readyState: "live" }, stop: () => stopped.push(source) } });
  f.session.leave(); await flush(); assert.deepEqual(stopped.sort(), ["camera", "microphone"]);
});
test("a share that ended with the browser's own Stop is not announced again when the person walks away later", async () => {
  const reasons: (string | undefined)[] = []; const f = fixture((dependencies, listener) => new VoiceRoomSession(dependencies, { ...listener, mediaStopped: reason => reasons.push(reason) })); await join(f);
  const publication = { track: liveVideoTrack(() => {}), source: "screen_share", isMuted: false }; f.rooms[0]!.emitLocalTrackPublished(publication);
  (publication.track.mediaStreamTrack as { readyState: string }).readyState = "ended"; f.rooms[0]!.emitLocalTrackUnpublished(publication); f.session.setTarget({ ...target, id: "B" }); await flush();
  assert.deepEqual(reasons, []);
});
test("a microphone that disappeared while voice was away does not come back as on: another one is opened, or it is off and that is said", async () => {
  for (const filtered of [false, true]) for (const another of [true, false]) {
    const f = fixture(); const track = await joinWithMicrophone(f), device = { readyState: "live" };
    // The noise filter goes on without its microphone, and sends silence.
    if (filtered) Object.assign(track, { mediaStream: { getTracks: () => [device] } });
    f.rooms[0]!.emitDisconnected(); await flush();
    (filtered ? device : track.mediaStreamTrack).readyState = "ended";
    f.timers.shift()!.callback(); await flush(); const room = f.rooms[1]!, asked = room.localParticipant.setMicrophoneEnabled;
    room.localParticipant.setMicrophoneEnabled = async (enabled: boolean) => { await asked(enabled); if (enabled && !another) throw Object.assign(new Error("none"), { name: "NotFoundError" }); };
    room.ready(); await flush();
    assert.deepEqual([f.states.at(-1)?.connected, f.states.at(-1)?.muted], [true, !another]); assert.deepEqual(room.publishedTracks, [], "nothing silent is sent");
    assert.equal(room.microphone.includes(true), true); assert.equal(f.states.at(-1)?.error?.message, another ? undefined : mediaControlError(Object.assign(new Error("none"), { name: "NotFoundError" }), "microphone").message);
  }
});
test("when the office gives the place away, camera and screen stop at once; the microphone is wanted again on return", async () => {
  const { f, reasons, stopped } = reasonFixture(); await joinWithScreenShare(f, stopped); const mic = { kind: "audio", mediaStreamTrack: { readyState: "live" }, muted: false, async mute() { this.muted = true; }, stop() { this.mediaStreamTrack.readyState = "ended"; } };
  await f.session.setMuted(false); f.rooms[0]!.localParticipant.audioTrackPublications.set("mic", { track: mic, source: "microphone", isMuted: false });
  f.session.suspend("realtime"); await flush(); assert.equal(stopped.value, false, "a short loss keeps them");
  f.session.suspend("realtime", false); await flush();
  assert.equal(stopped.value, true); assert.equal(mic.mediaStreamTrack.readyState, "ended"); assert.deepEqual(reasons, ["connection-lost"]);
  f.session.resume(target, "realtime"); await flush(); f.rooms[1]!.ready(); await flush();
  assert.deepEqual(f.rooms[1]!.publishedTracks, []); assert.equal(f.states.at(-1)?.muted, false); assert.ok(f.rooms[1]!.microphone.includes(true));
});

test("confirmed sign-in loss stops held devices and blocks reconnect and controls until a muted restoration", async () => {
  for (const kind of ["meeting", "spotlight"] as const) {
    const access = new SessionMediaAccess();
    const f = fixture((dependencies, listener) =>
      officeMedia.createOfficeMediaSession(
        { ...dependencies, sessionAccess: access, screenElsewhere: true },
        listener,
      ),
    );
    f.session.setTarget({ ...target, kind });
    await flush();
    f.rooms[0]!.ready();
    await flush();
    await f.session.setMuted(false);
    const stopped: string[] = [];
    for (const [source, type] of [
      ["camera", "video"],
      ["microphone", "audio"],
    ] as const) {
      f.rooms[0]!.localParticipant[`${type}TrackPublications`].set(source, {
        source,
        isMuted: false,
        track: {
          kind: type,
          mediaStreamTrack: { readyState: "live" },
          stop() {
            stopped.push(source);
          },
        },
      });
    }
    f.session.suspend("realtime");
    access.set(false);
    assert.deepEqual(stopped.sort(), ["camera", "microphone"]);
    assert.equal(f.states.at(-1)?.connected, false);
    assert.equal(f.states.at(-1)?.muted, true);
    f.session.resume({ ...target, kind }, "realtime");
    f.session.restoreMicrophone();
    f.session.retryNow();
    f.session.reconnect();
    let ran = false;
    await f.session.control(async () => {
      ran = true;
    });
    await flush();
    assert.equal(ran, false);
    assert.equal(f.rooms.length, 1);
    access.set(true);
    await flush();
    assert.equal(f.rooms.length, 2);
    f.rooms[1]!.ready();
    await flush();
    assert.equal(f.states.at(-1)?.connected, true);
    assert.equal(f.states.at(-1)?.muted, true);
    assert.equal(f.rooms[1]!.publishedTracks.length, 0);
    await f.session.dispose();
  }
});

test("a pending join cannot return after confirmed sign-in loss, including page resume", async () => {
  const access = new SessionMediaAccess();
  const f = fixture((dependencies, listener) =>
    officeMedia.createOfficeMediaSession(
      { ...dependencies, sessionAccess: access },
      listener,
    ),
  );
  f.session.setTarget(target);
  await flush();
  access.set(false);
  f.rooms[0]!.ready();
  f.session.resume(target, "browser");
  f.session.setTarget({ ...target, id: "B" });
  await flush();
  assert.equal(f.states.at(-1)?.connected, false);
  assert.equal(f.rooms.length, 1);
  assert.equal(f.timers.length, 0);
  await f.session.dispose();
  access.set(true);
  await flush();
  assert.equal(f.rooms.length, 1);
});

test("a microphone permission answered after confirmed sign-out releases the track without publishing it", async () => {
  const access = new SessionMediaAccess();
  const f = fixture((dependencies, listener) => officeMedia.createOfficeMediaSession({ ...dependencies, sessionAccess: access }, listener));
  await join(f);
  const room = f.rooms[0]!;
  let accept!: (tracks: unknown[]) => void;
  room.localParticipant.createTracks = () => new Promise(done => { accept = done; });
  const request = f.session.setMuted(false);
  await flush();
  access.set(false);
  let stopped = false;
  accept([{ mediaStreamTrack: { readyState: "live" }, stop: () => { stopped = true; } }]);
  await request;
  await flush();
  assert.ok(stopped);
  assert.deepEqual(room.publishedTracks, []);
  assert.equal(f.states.at(-1)?.muted, true);
  await f.session.dispose();
});
