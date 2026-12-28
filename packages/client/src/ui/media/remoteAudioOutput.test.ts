import { generateVillage } from "@gammyverse/shared";
import assert from "node:assert/strict";
import test from "node:test";
import { RemoteAudioOutput, speakerSupport, type OutputTrack } from "./remoteAudioOutput";
import { proximityFade, remoteSoundVolume, type RemoteSound } from "./remoteAudioVolume";
import { distanceToPlayer } from "./playerDistance";

class Node { outputs: unknown[] = []; gain = { value: 1 }; connect(target: unknown) { this.outputs.push(target); } disconnect() { this.outputs = []; } }
class FakeContext extends EventTarget {
  state = "suspended"; speakers = new Node(); gains: Node[] = []; allowed = false; sinks: string[] = []; carrier = Object.assign(new Node(), { stream: {} });
  get destination() { return this.speakers; }
  createGain() { const node = new Node(); this.gains.push(node); return node; }
  createMediaStreamDestination() { return this.carrier; }
  async resume() { if (!this.allowed) return; this.state = "running"; this.dispatchEvent(new Event("statechange")); }
}
class SinkContext extends FakeContext { async setSinkId(id: string) { if (id === "missing") throw new Error("not found"); this.sinks.push(id); } }
class Speaker { paused = true; sinks: string[] = []; srcObject: unknown = null; async setSinkId(id: string) { this.sinks.push(id); } async play() { this.paused = false; } }
function track(isMuted = false) {
  const element = { autoplay: false, muted: false, removed: false, remove() { this.removed = true; } };
  const fake = { isMuted, volumes: [] as number[], context: null as FakeContext | null, element, attachedElements: [] as unknown[],
    setAudioContext(context: FakeContext) { fake.context = context; }, attach() { fake.attachedElements.push(element); return element; },
    detach() { fake.attachedElements = []; return [element]; }, setVolume(value: number) { fake.volumes.push(value); } };
  return fake as typeof fake & OutputTrack;
}
function fixture(context: FakeContext | null, volume: (sound: RemoteSound, all: RemoteSound[]) => number = () => 1) {
  const speaker = new Speaker(); let changes = 0;
  const output = new RemoteAudioOutput({ createContext: () => context as unknown as AudioContext | null, createSpeaker: () => speaker as unknown as HTMLAudioElement, place() {} }, volume);
  output.subscribe(() => { changes++; });
  return { output, speaker, changes: () => changes };
}
const bob = { username: "bob", kind: "meeting", source: "microphone" } as const;

test("everybody plays through one mixer, which the headphones button silences without touching the tracks", () => {
  const context = new FakeContext(); const { output } = fixture(context); const voice = track();
  output.attach(voice, bob);
  const mixer = context.gains[0]!;
  assert.equal(context.destination as unknown, mixer, "LiveKit connects a person to the mixer instead of the speakers");
  assert.deepEqual(mixer.outputs, [context.speakers]);
  output.setMuted(true); assert.equal(mixer.gain.value, 0);
  output.setMuted(false); assert.equal(mixer.gain.value, 1);
  assert.deepEqual(voice.volumes, [1]);
});

test("sound the browser holds back is reported until a click releases it", async () => {
  const context = new FakeContext(); const { output, changes } = fixture(context);
  assert.equal(output.blocked, false, "nobody to hear, nothing to say");
  const voice = track(); output.attach(voice, bob);
  assert.equal(output.blocked, true); assert.ok(changes() > 0);
  output.setMuted(true); assert.equal(output.blocked, false, "the person switched the sound off"); output.setMuted(false);
  context.allowed = true; const before = changes(); output.unlock(); await Promise.resolve();
  assert.equal(output.blocked, false); assert.ok(changes() > before);
});

test("the speaker is chosen on the context, or through one audio element where the context cannot", async () => {
  const modern = new SinkContext(); const first = fixture(modern);
  first.output.prefer("saved"); first.output.attach(track(), bob); await first.output.setSpeaker("headset");
  assert.deepEqual(modern.sinks, ["saved", "headset"]); assert.deepEqual(first.speaker.sinks, []);
  await assert.rejects(first.output.setSpeaker("missing"));
  const older = new FakeContext(); const second = fixture(older);
  second.output.prefer("default"); second.output.attach(track(), bob); await second.output.setSpeaker("default");
  assert.deepEqual(older.gains[0]!.outputs, [older.speakers], "the default speaker needs no detour");
  await second.output.setSpeaker("headset");
  assert.deepEqual(second.speaker.sinks, ["headset"]); assert.equal(second.speaker.paused, false);
  assert.deepEqual(older.gains[0]!.outputs, [older.carrier], "played once, through the element");
  await second.output.setSpeaker(""); assert.deepEqual(second.speaker.sinks, ["headset", ""]);
});

test("a voice and the sound of a shared tab from one person are two sounds; leaving a room keeps the spotlight", () => {
  const { output } = fixture(new FakeContext(), sound => sound.source === "microphone" ? 0.5 : 1);
  const voice = track(); const tab = track(); const spotlight = track();
  output.attach(voice, bob); output.attach(tab, { ...bob, source: "screen_share_audio" }); output.attach(spotlight, { ...bob, username: "carol", kind: "spotlight" });
  assert.equal(voice.volumes.at(-1), 0.5); assert.equal(tab.volumes.at(-1), 1);
  output.detach(tab); assert.equal(tab.element.removed, true); assert.equal(voice.element.removed, false);
  output.detachAll(sound => sound.kind !== "spotlight");
  assert.equal(voice.element.removed, true); assert.equal(spotlight.element.removed, false);
});

test("without Web Audio the elements are muted themselves", () => {
  const { output } = fixture(null); const voice = track(); output.attach(voice, bob);
  output.setMuted(true); assert.equal(voice.element.muted, true); assert.equal(output.blocked, false);
  const late = track(); output.attach(late, bob); assert.equal(late.element.muted, true);
});

test("speaker choice is offered only where the browser can do it", () => {
  const able = { prototype: { setSinkId() {} } }; const unable = { prototype: {} };
  assert.equal(speakerSupport({ AudioContext: able, HTMLMediaElement: able }), "context");
  assert.equal(speakerSupport({ AudioContext: unable, HTMLMediaElement: able }), "element");
  assert.equal(speakerSupport({ AudioContext: unable, HTMLMediaElement: unable }), null);
});

test("a spotlight speaker is heard once: through the spotlight, or through the conversation while the spotlight is off or muted", () => {
  const spotlight: RemoteSound = { username: "bob", kind: "spotlight", source: "microphone" };
  const nearby: RemoteSound = { ...bob, kind: "proximity" }; const far = { level: 1, fade: 0 };
  const heard = (all: RemoteSound[], off = false) => all.map(sound => remoteSoundVolume(sound, all, far, off));
  assert.deepEqual(heard([spotlight, nearby]), [1, 0], "a speaker far away in the same group is heard at full volume");
  assert.deepEqual(heard([spotlight, bob], true), [0, 1], "in a meeting the spotlight is quiet but the meeting is not");
  assert.deepEqual(heard([{ ...spotlight, muted: true }, bob]).slice(1), [1]);
  assert.deepEqual(heard([spotlight, { ...bob, source: "screen_share_audio" }]), [1, 1]);
});

test("volume fades with the distance to the other person", () => {
  const person = (username: string, x: number, presence = "online") => ({ username, presence, x, z: 0 });
  const players = new Map([["me", person("alice", 0)], ["b", person("Bob", 9)], ["c", person("carol", 3, "away")], ["mine", person("alice", 4)]]);
  assert.equal(distanceToPlayer(players, "me", "bob"), 9); assert.equal(distanceToPlayer(players, "me", "carol"), null); assert.equal(distanceToPlayer(players, null, "bob"), null);
  assert.deepEqual([0, 5, 10, 30].map(proximityFade), [1, 1, 0, 0]); assert.ok(proximityFade(9) > 0 && proximityFade(9) < proximityFade(7));
});

test("team conversations stay at full volume beyond the outdoor radius and mute across walls", () => {
  const { layout } = generateVillage({ teamCount: 2, peoplePerTeam: 4, seed: 1 });
  const person = (username: string, x: number) => ({ username, presence: "online", x, z: -30 });
  const players = new Map([["a", person("ann", -23.5)], ["b", person("bob", -13)]]);
  assert.equal(distanceToPlayer(players, "a", "bob", layout), 0);
  players.set("b", person("bob", -12.4));
  assert.equal(distanceToPlayer(players, "a", "bob", layout), null);
  assert.equal(distanceToPlayer(players, "b", "ann", layout), null);
});
