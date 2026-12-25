import assert from "node:assert/strict";
import test from "node:test";
import { createProximityAudioToken, createSpotlightToken } from "./service.js";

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
