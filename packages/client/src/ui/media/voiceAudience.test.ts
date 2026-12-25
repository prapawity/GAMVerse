import assert from "node:assert/strict";
import test from "node:test";
import { VOICE_ACCESS_ENDED_TOPIC, writeVoiceAccessEnded, type ConversationKind } from "@gammyverse/shared";
import { VoiceAudience, voiceAudience } from "./voiceAudience";

const person = (name: string) => ({ sessionId: name, mediaIdentity: `${name}-media` });
const chain = ["anna", "ben", "cleo"].map(person);
const voice = { trackSid: "TR_voice", kind: "audio" }; const tabSound = { trackSid: "TR_tab", kind: "audio" }; const camera = { trackSid: "TR_camera", kind: "video" };
const share = (...tracks: object[]) => tracks as unknown as Parameters<typeof voiceAudience>[4];
type Room = NonNullable<Parameters<VoiceAudience["enter"]>[0]>;
type Entry = { participantIdentity: string; allowAll: boolean; allowedTrackSids?: string[] };

function fixture() {
  const calls: { allowAll: boolean; entries: Entry[] }[] = []; let near = new Set<string>();
  const audience = new VoiceAudience(() => near, () => "anna");
  const room = () => {
    const handlers = new Map<string, (...args: unknown[]) => void>(); const trackPublications = new Map<string, object>([["voice", voice]]);
    const fake = { state: "connecting", on(event: string, listener: (...args: unknown[]) => void) { handlers.set(event, listener); },
      localParticipant: { trackPublications, setTrackSubscriptionPermissions: (allowAll: boolean, entries: Entry[]) => { calls.push({ allowAll, entries }); } } };
    return { fake, trackPublications, room: fake as unknown as Room, say(state: string, event: string) { fake.state = state; handlers.get(event)?.(); }, told(name: string, { sender, topic = VOICE_ACCESS_ENDED_TOPIC }: { sender?: object; topic?: string } = {}) { handlers.get("dataReceived")?.(writeVoiceAccessEnded([`${name}-media`]), sender, 0, topic); } };
  };
  return { audience, calls, room, near: (...names: string[]) => { near = new Set(names); audience.refresh(); }, heard: () => calls.at(-1)!.entries.filter(entry => entry.allowAll).map(entry => entry.participantIdentity) };
}
const talk = (kind: ConversationKind, id: string, ...names: string[]) => ({ kind, mediaTarget: { id }, members: names.map(person) });

test("in a chain of three the person at the far end sees but does not receive the sound, and a stranger gets nothing", () => {
  assert.deepEqual(voiceAudience("proximity", chain, new Set(["ben"]), "anna", share(voice, tabSound, camera)), [
    { participantIdentity: "ben-media", allowAll: true },
    { participantIdentity: "cleo-media", allowAll: false, allowedTrackSids: ["TR_camera"] },
  ]);
  assert.deepEqual(voiceAudience("proximity", chain, new Set(["anna", "cleo"]), "ben", share(voice)).map(entry => entry.allowAll), [true, true]);
});

for (const kind of ["meeting", "private"] as const) test(`${kind} room: every member receives everything, wherever they sit, and somebody who left or lost access gets nothing`, () => {
  const f = fixture(); const { room, say } = f.room();
  f.audience.know(talk(kind, "room", "anna", "ben", "guest")); f.audience.enter(room, { kind, id: "room" });
  assert.equal(f.calls.length, 0, "nothing can be sent before the connection stands");
  say("connected", "connected");
  assert.equal(f.calls[0]!.allowAll, false, "an open room would let in everybody with an old ticket");
  assert.deepEqual(f.heard(), ["ben-media", "guest-media"]);
  f.audience.know(talk(kind, "room", "anna", "ben"));
  assert.deepEqual(f.calls.at(-1), { allowAll: false, entries: [{ participantIdentity: "ben-media", allowAll: true }] });
});

test("the media server hears about changes only: who is near, who belongs, and what is shared", () => {
  const f = fixture(); const first = f.room();
  f.near("ben"); assert.equal(f.calls.length, 0, "no conversation");
  f.audience.know({ kind: "proximity", mediaTarget: { id: "group" }, members: chain }); f.audience.enter(first.room, { kind: "proximity", id: "group" });
  first.say("connected", "connected"); f.audience.refresh(); assert.equal(f.calls.length, 1); assert.equal(f.calls[0]!.allowAll, false);
  f.near("ben", "cleo"); assert.equal(f.calls.length, 2, "cleo came within earshot");
  f.near("ben"); first.trackPublications.set("camera", camera); f.audience.refresh(); assert.equal(f.calls.length, 4);
  const second = f.room(); f.audience.enter(second.room, { kind: "proximity", id: "group" }); second.say("connected", "connected"); assert.equal(f.calls.length, 5, "a new room knows nothing yet");
  first.say("connected", "reconnected"); assert.equal(f.calls.length, 5, "a room that was left has no say any more");
  f.audience.enter(null, null); f.near(); assert.equal(f.calls.length, 5);
});

test("after a full reconnect the far person may see the camera again, which now has another track id", () => {
  const f = fixture(); const { room, say, trackPublications } = f.room(); trackPublications.set("camera", camera);
  f.audience.know(talk("proximity", "group", "anna", "ben", "cleo")); f.near("ben"); f.audience.enter(room, { kind: "proximity", id: "group" }); say("connected", "connected");
  say("reconnecting", "reconnecting"); trackPublications.set("camera", { ...camera, trackSid: "TR_camera_again" }); f.audience.refresh();
  assert.equal(f.calls.length, 1, "nothing can be sent meanwhile");
  say("connected", "reconnected");
  assert.deepEqual(f.calls.at(-1)!.entries.find(entry => !entry.allowAll)?.allowedTrackSids, ["TR_camera_again"]);
});

test("without a list for this room nobody receives anything, and on the way out the last list stays in force", () => {
  const f = fixture(); const { room, say } = f.room();
  f.audience.know(talk("meeting", "other", "anna", "stranger")); f.audience.enter(room, { kind: "meeting", id: "room" }); say("connected", "connected");
  assert.deepEqual(f.calls, [{ allowAll: false, entries: [] }]);
  f.audience.know(talk("meeting", "room", "anna", "ben")); assert.deepEqual(f.heard(), ["ben-media"]);
  f.audience.know(null); f.audience.know(talk("proximity", "group", "anna", "stranger"));
  assert.equal(f.calls.length, 2, "neither a lost office connection nor the next conversation changes this room");
});

test("who is near is remembered as it was at the loss, although the office empties its own list then", () => {
  const near = new Set(["ben"]), calls: Entry[][] = []; const audience = new VoiceAudience(() => near, () => "anna"); const f = fixture().room(); const target = { kind: "proximity" as const, id: "group", conversationId: "talk-1" };
  f.fake.localParticipant.setTrackSubscriptionPermissions = (_all, entries) => { calls.push(entries); };
  audience.know({ ...talk("proximity", "group", "anna", "ben"), id: "talk-1" }); audience.enter(fixture().room().room, target); audience.keep(); near.clear();
  audience.enter(f.room, target); f.say("connected", "connected"); assert.deepEqual(calls, [[{ participantIdentity: "ben-media", allowAll: true }]]);
});

test("the list kept for the loss ends with the conversation: the next one has its own people", () => {
  const f = fixture(); const first = f.room(), next = f.room(); const target = { kind: "proximity" as const, id: "group", conversationId: "talk-1" };
  f.audience.know({ ...talk("proximity", "group", "anna", "ben"), id: "talk-1" }); f.near("ben"); f.audience.enter(first.room, target); first.say("connected", "connected"); f.audience.keep();
  f.audience.know({ ...talk("proximity", "group", "anna", "cleo"), id: "talk-2" }); f.near("cleo"); f.audience.enter(next.room, { ...target, conversationId: "talk-2" }); next.say("connected", "connected");
  assert.deepEqual(f.heard(), ["cleo-media"]);
});

test("while the office line is lost exactly the same people receive me, also after the voice line was cut on the way", () => {
  const f = fixture(); const first = f.room(); const known = { ...talk("proximity", "group", "anna", "ben"), id: "talk-1" }; const target = { kind: "proximity" as const, id: "group", conversationId: "talk-1" };
  f.audience.know(known); f.near("ben"); f.audience.enter(first.room, target); first.say("connected", "connected"); assert.deepEqual(f.heard(), ["ben-media"]);
  f.audience.keep(); f.near(); f.audience.know({ ...talk("proximity", "group", "anna", "stranger"), id: "talk-2" }); f.near("stranger"); assert.equal(f.calls.length, 1, "nothing the office says now changes this room");
  const again = f.room(); f.audience.enter(null, null); f.audience.enter(again.room, target); again.say("connected", "connected"); assert.deepEqual(f.heard(), ["ben-media"]);
  f.audience.release(); assert.deepEqual(f.heard(), ["ben-media"], "the old room never learns about the next conversation");
  const next = f.room(); f.audience.enter(next.room, { ...target, conversationId: "talk-2" }); next.say("connected", "connected"); assert.deepEqual(f.heard(), ["stranger-media"]);
});

test("somebody who may not see the shared screen gets the voice and the camera, but neither the picture nor the sound of the screen", () => {
  const screen = { trackSid: "TR_screen", kind: "video", source: "screen_share" }, screenSound = { trackSid: "TR_sound", kind: "audio", source: "screen_share_audio" };
  const people = ["ben", "cleo"].map(name => ({ ...person(name), username: name })); const rule = (username?: string) => username !== "cleo";
  assert.deepEqual(voiceAudience("proximity", people, new Set(["ben", "cleo"]), "anna", share(voice, camera, screen, screenSound), rule), [
    { participantIdentity: "ben-media", allowAll: true }, { participantIdentity: "cleo-media", allowAll: false, allowedTrackSids: ["TR_camera", "TR_voice"] }]);
  assert.deepEqual(voiceAudience("proximity", people, new Set(), "anna", share(voice, camera, screen), rule)[1], { participantIdentity: "cleo-media", allowAll: false, allowedTrackSids: ["TR_camera"] }, "far away as well");
});
test("a newcomer is kept from the screen in the very message that lets them into the conversation", () => {
  const f = fixture(); f.audience.maySeeScreen = username => username !== "ben"; const { room, say } = f.room(); const known = talk("proximity", "group", "anna", "ben"); known.members.forEach(member => Object.assign(member, { username: member.sessionId }));
  f.audience.know(known); f.near("ben"); f.audience.enter(room, { kind: "proximity", id: "group" }); say("connected", "connected"); assert.deepEqual([f.calls.length, f.heard()], [1, []]);
  f.audience.maySeeScreen = () => true; f.audience.refresh(); assert.deepEqual(f.heard(), ["ben-media"]);
});

test("while the office restarts, somebody whose access has ended receives nothing any more, also with the old ticket", () => {
  const f = fixture(); const { room, say, told } = f.room(); const target = { kind: "meeting" as const, id: "room", conversationId: "talk-1" }, known = { ...talk("meeting", "room", "anna", "ben", "cleo", "dan"), id: "talk-1" };
  f.audience.know(known); f.audience.enter(room, target); say("connected", "connected");
  told("dan"); assert.equal(f.calls.length, 1, "as long as the office line stands, the office says who belongs there");
  f.audience.keep(); assert.deepEqual(f.heard(), ["ben-media", "cleo-media"], "the word can come just before the loss of the line");
  told("cleo", { sender: { identity: "ben-media" } }); told("cleo", { topic: "chat" }); assert.deepEqual(f.heard(), ["ben-media", "cleo-media"], "only the server says this");
  told("ben"); assert.deepEqual(f.heard(), ["cleo-media"]);
  f.audience.know(known); f.audience.enter(null, null); const again = f.room(); f.audience.enter(again.room, target); again.say("connected", "connected");
  assert.deepEqual(f.heard(), ["cleo-media"], "nor after the own voice line was cut on the way");
  f.audience.release(); f.audience.know(known); assert.deepEqual(f.heard(), ["ben-media", "cleo-media", "dan-media"], "the office decides again");
  f.audience.keep(); assert.deepEqual(f.heard(), ["ben-media", "cleo-media", "dan-media"], "a word from before that is over");
});
