import type { ConversationSnapshot } from "@gammyverse/shared";
import { RoomEvent } from "livekit-client";
import { voiceOutsideOffice, voiceThroughConnection } from "./officeVoice";
import { OfficeVoiceIntent, type MicrophoneAfterLoss, type VoiceFacts } from "./officeVoiceIntent";
import { VoiceHold } from "./voiceHold";
import type { VoicePath } from "./voicePath";
import type { Schedule } from "./voiceRetry";
import { VoiceRoomSession } from "./voiceRoomSession";
import type { VoiceRoom, VoiceRoomAdapter, VoiceSessionState } from "./voiceRoomTypes";
import type { VoiceTarget } from "./voiceTarget";

const TURNS_OF_PROMISES = 80;
export const flush = async () => { for (let turn = 0; turn < TURNS_OF_PROMISES; turn++) await Promise.resolve(); };

/** Time that passes only when a test says so. */
export function testClock() {
  let nowMs = 0; const timers: { atMs: number; run: () => void }[] = [];
  const schedule: Schedule = (run, delayMs) => { const timer = { atMs: nowMs + delayMs, run }; timers.push(timer); return () => { const index = timers.indexOf(timer); if (index >= 0) timers.splice(index, 1); }; };
  const pass = async (ms: number) => {
    const endMs = nowMs + ms; await flush();
    for (;;) {
      const next = timers.filter(timer => timer.atMs <= endMs).sort((one, other) => one.atMs - other.atMs)[0];
      if (!next) break;
      timers.splice(timers.indexOf(next), 1); nowMs = next.atMs; next.run(); await flush();
    }
    nowMs = endMs;
  };
  return { schedule, pass, nowMs: () => nowMs };
}

type FakeTrack = { kind: string; mediaStreamTrack: { readyState: string }; stop(): void };
const newTrack = (kind: string): FakeTrack => ({ kind, mediaStreamTrack: { readyState: "live" }, stop() { this.mediaStreamTrack.readyState = "ended"; } });
/** A voice room that publishes and forgets tracks as the library does. */
export class TestRoom {
  left = false; disconnects = 0; published: FakeTrack[] = [];
  private readonly handlers = new Map<string, Set<(...args: unknown[]) => void>>();
  private readonly put = (track: FakeTrack, source: string) => { this.published.push(track); (track.kind === "audio" ? this.localParticipant.audioTrackPublications : this.localParticipant.videoTrackPublications).set(source, { track, source, isMuted: false }); };
  private readonly turn = (source: string, kind: string, on: boolean) => {
    const tracks = kind === "audio" ? this.localParticipant.audioTrackPublications : this.localParticipant.videoTrackPublications;
    if (!on) { tracks.get(source)?.track.stop(); tracks.delete(source); } else if (!tracks.has(source)) this.put(newTrack(kind), source);
  };
  localParticipant = {
    audioTrackPublications: new Map<string, { track: FakeTrack; source: string; isMuted: boolean }>(), videoTrackPublications: new Map<string, { track: FakeTrack; source: string; isMuted: boolean }>(),
    isCameraEnabled: false, isScreenShareEnabled: false, unpublishTrack: async () => {},
    publishTrack: async (track: FakeTrack) => { this.put(track, track.kind === "audio" ? "microphone" : "camera"); },
    setMicrophoneEnabled: async (on: boolean) => { this.turn("microphone", "audio", on); },
    setCameraEnabled: async (on: boolean) => { this.turn("camera", "video", on); this.localParticipant.isCameraEnabled = on; }, setScreenShareEnabled: async () => {},
  };
  remoteParticipants = new Map();
  on(event: string, handler: (...args: unknown[]) => void) { this.handlers.set(event, (this.handlers.get(event) ?? new Set()).add(handler)); return this; }
  off(event: string, handler: (...args: unknown[]) => void) { this.handlers.get(event)?.delete(handler); return this; }
  emit(event: string, ...args: unknown[]) { this.handlers.get(event)?.forEach(handler => handler(...args)); }
  async connect() {}
  async disconnect(stopTracks = true) { this.left = true; this.disconnects++; if (stopTracks) this.published.forEach(track => track.stop()); }
  /** The microphone is sent in this room. */
  get microphone(): FakeTrack | null { return this.left ? null : this.localParticipant.audioTrackPublications.get("microphone")?.track ?? null; }
}

export class Refused extends Error {}
/** The real voice session in rooms that are not real. */
export function testVoice(clock: ReturnType<typeof testClock>, path?: VoicePath, watch = (adapter: VoiceRoomAdapter<VoiceRoom>) => adapter) {
  const rooms: TestRoom[] = [], states: VoiceSessionState[] = [], stopped: (string | undefined)[] = []; let refuse = false, shownMs = 0, sinceMs: number | null = null;
  const session = new VoiceRoomSession<VoiceRoom>({
    createRoom: async () => { const room = new TestRoom(); rooms.push(room); return watch({ room, events: RoomEvent, disconnectError: () => new Error("gone"), authorizationDenied: (error: Error) => error instanceof Refused, ...(path ? { path } : {}) } as unknown as VoiceRoomAdapter<VoiceRoom>); },
    fetchToken: async () => { if (refuse) throw new Refused("no"); return { url: "wss://voice", token: "ticket" }; }, schedule: clock.schedule, random: () => 0.5,
  }, {
    stateChanged: state => { states.push(state); if (state.connected) sinceMs ??= clock.nowMs(); else if (sinceMs !== null) { shownMs += clock.nowMs() - sinceMs; sinceMs = null; } },
    mediaStopped: reason => stopped.push(reason),
  });
  return { session, rooms, states, stopped, room: () => rooms.at(-1)!, state: () => states.at(-1)!, refuse: (on: boolean) => { refuse = on; }, /** For how long the page has shown voice as working. */ shownMs: () => shownMs + (sinceMs === null ? 0 : clock.nowMs() - sinceMs) };
}

/** One person in the office with the real session, hold and intent; the test plays the server. */
export function testOffice() {
  const clock = testClock(), voice = testVoice(clock), { session } = voice; const shown: (MicrophoneAfterLoss | null)[] = [];
  const facts: VoiceFacts & { here: string[] } = { snapshot: null, target: null, mode: "off", sessionKey: "entry-1", voiceOff: false, me: "ann", here: ["ann", "ben", "cleo"], inOffice: () => new Set(facts.here) };
  const hold = new VoiceHold(() => {}, clock.schedule);
  const intent = new OfficeVoiceIntent(() => session, hold, { release() {} }, () => facts, state => shown.push(state), clock.schedule, clock.nowMs);
  const enter = () => voiceThroughConnection(hold, { keep() {} }, () => session, () => {});
  let line = enter();
  /** Who the server says is in my conversation; null while there is no office line. */
  const says = (people: string[] | null, { id = "talk-1", run = "run-1" } = {}) => {
    const members = people?.map(username => ({ username, sessionId: username, mediaIdentity: username })) ?? [];
    facts.snapshot = people && { officeId: "office", roomIncarnationId: run, conversation: members.length ? { id, kind: "proximity", generation: 1, mediaTarget: { id: `room-${id}` }, members } : null } as unknown as ConversationSnapshot;
    facts.mode = members.length ? "join" : "off";
    facts.target = members.length ? { kind: "proximity", id: `room-${id}`, officeId: "office", sessionKey: facts.sessionKey!, conversationId: id, roomIncarnationId: run, conversationGeneration: 1 } as VoiceTarget : null;
    intent.update();
  };
  return {
    ...voice, clock, facts, intent, shown, says, pass: clock.pass, microphoneOn: () => voice.room().microphone !== null, shownWord: () => shown.at(-1) ?? null,
    /** Everybody talks, and my microphone is on. */
    talk: async (people = ["ann", "ben", "cleo"]) => { says(people); await clock.pass(100); await session.setMuted(false); intent.update(); await clock.pass(100); },
    dropLine: () => { line.lost(); says(null); },
    /** The line has ended for good; a new entry follows. */
    endLine: (closeCode: number, again = true) => { line.ended(closeCode); voiceOutsideOffice(hold, session, intent, again); says(null); },
    enterAgain: (here: string[]) => { facts.sessionKey = "entry-2"; facts.here = here; line = enter(); }, sameLineAgain: () => line.returned(),
  };
}
