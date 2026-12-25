import assert from "node:assert/strict";
import test from "node:test";
import { TrackSource, type RoomServiceClient } from "livekit-server-sdk";
import { createProximityAudioToken, createSpotlightToken, muteVoiceParticipantTracks } from "./service.js";

Object.assign(process.env, { LIVEKIT_URL: "wss://media.test", LIVEKIT_API_KEY: "key", LIVEKIT_API_SECRET: "a-secret-that-is-long-enough-for-tests" });
const grant = (token: string) => (JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()) as { video: { canPublish: boolean; canPublishSources: string[] } }).video;
const EVERYTHING = ["microphone", "camera", "screen_share", "screen_share_audio"];

test("a speaker may share voice, camera, screen and its sound, in the spotlight as in a conversation; a listener nothing", async () => {
  const group = "0123456789abcdef01234567";
  assert.deepEqual(grant((await createSpotlightToken("alice", "alice-1", "spotlight-room", true)).token).canPublishSources, EVERYTHING);
  assert.deepEqual(grant((await createProximityAudioToken("alice", "alice-1", "office", group)).token).canPublishSources, EVERYTHING);
  for (const { token } of [await createSpotlightToken("bob", "bob-1", "spotlight-room", false), await createProximityAudioToken("bob", "bob-1", "office", group, "listen")]) {
    assert.equal(grant(token).canPublish, false); assert.deepEqual(grant(token).canPublishSources ?? [], []);
  }
});

test("stopping somebody's screen share also silences its sound, and nothing else of theirs", async () => {
  const muted: string[] = [];
  const tracks = [TrackSource.MICROPHONE, TrackSource.CAMERA, TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO].map(source => ({ source, sid: TrackSource[source], muted: false }));
  const service = {
    listRooms: async () => [{ name: "room" }],
    listParticipants: async () => [{ identity: "alice", tracks }, { identity: "bob", tracks }],
    mutePublishedTrack: async (_room: string, identity: string, sid: string) => { muted.push(`${identity}:${sid}`); },
  } as unknown as RoomServiceClient;
  assert.equal(await muteVoiceParticipantTracks("room", ["alice"], "screen_share", service), 2);
  assert.deepEqual(muted, ["alice:SCREEN_SHARE", "alice:SCREEN_SHARE_AUDIO"]);
});

test("nobody in the spotlight may send data messages, which the pages take for the word of the server", async () => {
  for (const speaks of [true, false]) assert.equal((grant((await createSpotlightToken("alice", "alice-1", "spotlight-room", speaks)).token) as unknown as { canPublishData: boolean }).canPublishData, false);
});
