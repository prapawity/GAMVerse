import assert from "node:assert/strict";
import test from "node:test";
import { DisconnectReason, RoomEvent, type LocalAudioTrack, type RoomEventCallbacks } from "livekit-client";
import { VoiceRoomSession } from "../ui/media/voiceRoomSession";
import type { VoiceRoom } from "../ui/media/voiceRoomTypes";
import type { VoiceTarget } from "../ui/media/voiceTarget";
import { MAX_REBUILDS_IN_A_ROW, NoiseFilter, NOISE_FILTER_SAMPLE_RATE_HZ, type NoiseReductionResult } from "./noiseFilter";

class FakeContext {
  state = "running";
  resumed = 0;
  currentTime = 0;
  private listeners: Array<() => void> = [];
  constructor(readonly sampleRate = NOISE_FILTER_SAMPLE_RATE_HZ) {}
  addEventListener(_event: string, listener: () => void) { this.listeners.push(listener); }
  async resume() { this.resumed++; this.change("running"); }
  async close() { this.change("closed"); }
  change(state: string) { this.state = state; this.listeners.forEach(listener => listener()); }
  createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
  createMediaStreamDestination() {
    const track = { readyState: "live", context: this, stop() { track.readyState = "ended"; } };
    return { stream: { getAudioTracks: () => [track], getTracks: () => [track] } };
  }
}
type Processed = { readyState: string; context: FakeContext };
/** The LiveKit track contract that matters here: the Room lends its context, and the sender gets the processed track. */
class FakeMicrophone {
  kind = "audio";
  lentContext = new FakeContext();
  processor: any;
  stopped = 0;
  get mediaStreamTrack(): Processed { return this.processor?.processedTrack ?? { readyState: "live" }; }
  setAudioContext(context: FakeContext) { this.lentContext = context; }
  async setProcessor(processor: any) {
    await this.processor?.destroy();
    await processor.init({ track: {}, audioContext: this.lentContext });
    this.processor = processor;
  }
  async stopProcessor() { this.stopped++; await this.processor?.destroy(); this.processor = undefined; }
  stop() {}
}
/** Audible only while the filter graph runs. */
const audible = (microphone: FakeMicrophone) => microphone.mediaStreamTrack.readyState === "live" && microphone.mediaStreamTrack.context.state === "running";
(globalThis as { MediaStream?: unknown }).MediaStream ??= class { constructor(readonly tracks: unknown[]) {} };

function filterFixture(sampleRate = NOISE_FILTER_SAMPLE_RATE_HZ) {
  const contexts: FakeContext[] = [], lost: NoiseReductionResult[] = [];
  const filter = new NoiseFilter({
    createContext: () => { const context = new FakeContext(sampleRate); contexts.push(context); return context as unknown as AudioContext; },
    createFilter: async () => ({ connect() {}, disconnect() {}, destroy() {} }) as never,
    gaveUp: result => lost.push(result),
  });
  return { filter, contexts, lost };
}
const asTrack = (microphone: FakeMicrophone) => microphone as unknown as LocalAudioTrack;

class FakeRoom {
  context = new FakeContext();
  handlers = new Map<string, any>();
  published: FakeMicrophone[] = [];
  constructor(private readonly microphone: FakeMicrophone) {}
  localParticipant: any = {
    audioTrackPublications: new Map(), videoTrackPublications: new Map(),
    setMicrophoneEnabled: async (enabled: boolean) => { if (enabled) await this.localParticipant.publishTrack(this.microphone); }, setCameraEnabled: async () => undefined, setScreenShareEnabled: async () => undefined,
    unpublishTrack: async () => { this.localParticipant.audioTrackPublications.clear(); },
    publishTrack: async (track: FakeMicrophone) => {
      track.setAudioContext(this.context);
      this.published.push(track);
      const publication = { track, source: "microphone", isMuted: false };
      this.localParticipant.audioTrackPublications.set("microphone", publication);
      this.handlers.get(RoomEvent.LocalTrackPublished)?.(publication);
    },
  };
  on(event: string, handler: any) { this.handlers.set(event, handler); return this; }
  off(event: string) { this.handlers.delete(event); return this; }
  async connect() {}
  async disconnect() { this.context.change("closed"); }
}
const target: VoiceTarget = { kind: "proximity", id: "group-a", officeId: "office", sessionKey: "session" };
async function flush() { for (let index = 0; index < 80; index++) await Promise.resolve(); }

test("a microphone that is kept across a room change is still audible through the noise filter", async () => {
  const { filter } = filterFixture();
  const rooms: FakeRoom[] = []; const microphone = new FakeMicrophone();
  const session = new VoiceRoomSession<VoiceRoom>({
    createRoom: async () => {
      const room = new FakeRoom(microphone); rooms.push(room);
      return { room: room as never, events: RoomEvent, disconnectError: (reason?: DisconnectReason) => new Error(String(reason)), authorizationDenied: () => false };
    },
    fetchToken: async () => ({ url: "wss://fixture", token: "token" }),
  }, {
    stateChanged() {},
    localTracksChanged: (_room, publication) => { if (publication) void filter.set(publication.track as LocalAudioTrack, true); },
  });
  session.setTarget(target); await flush();
  await session.setMuted(false); await flush();
  assert.equal(audible(microphone), true, "the filter runs in the first room");
  session.setTarget({ ...target, id: "group-b" }); await flush();
  assert.equal(rooms[0]!.context.state, "closed", "LiveKit closes the context of the room that was left");
  assert.deepEqual(rooms[1]!.published, [microphone], "the captured microphone moves to the next room");
  assert.equal(audible(microphone), true, "the kept microphone must not turn silent");
  await session.dispose();
});

test("a processor whose context was closed is rebuilt instead of reused", async () => {
  const { filter, contexts } = filterFixture();
  const microphone = new FakeMicrophone();
  await filter.set(asTrack(microphone), true);
  contexts[0]!.change("closed");
  assert.deepEqual(await filter.set(asTrack(microphone), true), { supported: true, enabled: true });
  assert.equal(contexts.length, 2);
  assert.equal(audible(microphone), true);
});

test("a working processor is reused, all microphones share one context, and a suspended context is woken", async () => {
  const { filter, contexts } = filterFixture();
  const first = new FakeMicrophone(); const second = new FakeMicrophone();
  await filter.set(asTrack(first), true);
  const processor = first.processor;
  await filter.set(asTrack(first), true); await filter.set(asTrack(second), true);
  assert.equal(first.processor, processor);
  assert.equal(contexts.length, 1);
  contexts[0]!.change("suspended");
  assert.equal(contexts[0]!.resumed, 1);
  assert.equal(audible(first), true);
});

test("switching the filter off stops the processor, and an unusable sample rate falls back to the browser filter", async () => {
  const { filter } = filterFixture();
  const microphone = new FakeMicrophone();
  await filter.set(asTrack(microphone), true);
  assert.deepEqual(await filter.set(asTrack(microphone), false), { supported: true, enabled: false });
  assert.equal(microphone.stopped, 1);
  const other = filterFixture(44_100);
  const result = await other.filter.set(asTrack(new FakeMicrophone()), true);
  assert.equal(result.supported, false);
  assert.match(result.reason ?? "", /48 kHz.*Browser noise suppression remains active/);
});

/** Real time and the audio clock go on together, the audio clock at `speed`. */
async function run(filter: NoiseFilter, contexts: FakeContext[], seconds: number, speed: number, fromMs: number): Promise<number> {
  for (let second = 1; second <= seconds; second++) {
    contexts.at(-1)!.currentTime += speed;
    await filter.check(fromMs + second * 1_000);
  }
  return fromMs + seconds * 1_000;
}

test("a filter whose clock runs at half speed is built again on a new context, a healthy one is left alone", async () => {
  const { filter, contexts } = filterFixture();
  const microphone = new FakeMicrophone();
  await filter.set(asTrack(microphone), true);
  const first = microphone.processor;
  const now = await run(filter, contexts, 20, 0.99, 0);
  assert.equal(microphone.processor, first, "full speed changes nothing");
  await run(filter, contexts, 2, 0.5, now);
  assert.notEqual(microphone.processor, first, "the slow graph is replaced");
  assert.equal(contexts.length, 2);
  assert.equal(contexts[0]!.state, "closed", "the slow context is not kept");
  assert.equal(audible(microphone), true);
});

test("one slow second and a context that stands still are no reason to build the filter again", async () => {
  const { filter, contexts } = filterFixture();
  const microphone = new FakeMicrophone();
  await filter.set(asTrack(microphone), true);
  let now = await run(filter, contexts, 3, 1, 0);
  now = await run(filter, contexts, 1, 0.5, now);
  now = await run(filter, contexts, 3, 1, now);
  contexts[0]!.state = "suspended";
  await run(filter, contexts, 5, 0, now);
  assert.equal(contexts.length, 1);
});

test("after a freeze every running microphone gets a new graph at once, one that was switched off gets none", async () => {
  const { filter, contexts } = filterFixture();
  const running = new FakeMicrophone(), off = new FakeMicrophone();
  await filter.set(asTrack(running), true); await filter.set(asTrack(off), true); await filter.set(asTrack(off), false);
  const old = running.processor;
  await filter.renew();
  assert.notEqual(running.processor, old);
  assert.equal(running.mediaStreamTrack.context, contexts[1]);
  assert.equal(off.processor, undefined);
});

test("a computer that is always too slow keeps its microphone without the filter, and that is said", async () => {
  const { filter, contexts, lost } = filterFixture();
  const microphone = new FakeMicrophone();
  await filter.set(asTrack(microphone), true);
  await run(filter, contexts, 30, 0.5, 0);
  assert.equal(contexts.length, 1 + MAX_REBUILDS_IN_A_ROW);
  assert.equal(microphone.processor, undefined);
  assert.equal(lost.length, 1);
  assert.equal(lost[0]!.supported, false);
});

test("a filter that cannot be built again after a freeze is said, and the microphone goes on without it", async () => {
  const lost: NoiseReductionResult[] = []; let built = 0;
  const filter = new NoiseFilter({
    createContext: () => new FakeContext() as unknown as AudioContext, gaveUp: result => lost.push(result),
    createFilter: async () => { if (++built > 1) throw new Error("No worklet."); return { connect() {}, disconnect() {}, destroy() {} } as never; },
  });
  await filter.set(asTrack(new FakeMicrophone()), true); await filter.renew();
  assert.equal(lost.length, 1); assert.equal(lost[0]!.supported, false); assert.match(lost[0]!.reason ?? "", /No worklet/);
});
