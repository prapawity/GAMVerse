import assert from "node:assert/strict";
import test from "node:test";
import { NO_SPOTLIGHT_MEDIA, sameSpotlightMedia, spotlightMedia, spotlightSharingLabel } from "./spotlightMedia";

const speaker = (name: string, audio: object[], video: object[]) => [name, { identity: `${name}-1`, name, audioTrackPublications: new Map(audio.map((item, index) => [`a${index}`, item])), videoTrackPublications: new Map(video.map((item, index) => [`v${index}`, item])) }] as const;
const room = (...people: ReturnType<typeof speaker>[]) => ({ name: "spotlight", remoteParticipants: new Map(people) }) as unknown as Parameters<typeof spotlightMedia>[0];
const camera = { source: "camera", track: { id: "camera" }, isMuted: false };
const screen = { source: "screen_share", track: { id: "screen" }, isMuted: false };
const voice = { source: "microphone", track: { id: "voice" }, isMuted: false };

test("the audience gets every speaker's sound, slides first, and no frozen picture of a camera that is off", () => {
  const media = spotlightMedia(room(speaker("alice", [voice], [camera]), speaker("bob", [voice, { ...voice, source: "screen_share_audio" }], [{ ...camera, isMuted: true }, screen]), speaker("listener", [], [])));
  assert.deepEqual(media.pictures.map(picture => [picture.username, picture.source]), [["bob", "screen_share"], ["alice", "camera"]]);
  assert.deepEqual(media.sounds.map(sound => sound.username), ["alice", "bob", "bob"]);
  assert.equal(new Set(media.sounds.map(sound => sound.key)).size, 3, "a voice and the sound of a shared tab are two sounds");
});

test("a listener who comes or goes changes nothing, a speaker's new picture does", () => {
  const before = spotlightMedia(room(speaker("alice", [voice], [camera])));
  assert.equal(sameSpotlightMedia(before, spotlightMedia(room(speaker("alice", [voice], [camera]), speaker("listener", [], [])))), true);
  assert.equal(sameSpotlightMedia(before, spotlightMedia(room(speaker("alice", [voice], [camera, screen])))), false);
  assert.equal(sameSpotlightMedia(before, NO_SPOTLIGHT_MEDIA), false);
});

test("the speaker reads what is really shared", () => {
  assert.equal(spotlightSharingLabel({ microphone: false, camera: false, screen: false }), "Nothing of yours is shared right now.");
  assert.equal(spotlightSharingLabel({ microphone: true, camera: false, screen: false }), "Your microphone is shared with the office.");
  assert.equal(spotlightSharingLabel({ microphone: true, camera: true, screen: true }), "Your microphone, camera and screen are shared with the office.");
});
