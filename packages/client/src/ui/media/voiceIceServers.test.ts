import assert from "node:assert/strict";
import test from "node:test";
import { relaysOnly } from "./voiceIceServers";
import { createVoiceRoom } from "./voiceRoomSdk";

const STUN = { urls: ["stun:stun.example.com:3478", "stuns:stun.example.com:5349"], username: "", credential: "" };
const RELAY = { urls: ["turn:voice.example.com:3478?transport=udp", "turns:voice.example.com:443?transport=tcp"], username: "one", credential: "two" };

test("public address servers go, relays keep their addresses and their key", () => {
  assert.deepEqual(relaysOnly([STUN, RELAY]), [RELAY]);
  assert.deepEqual(relaysOnly([{ ...RELAY, urls: [...STUN.urls, ...RELAY.urls] }]), [RELAY]);
  assert.deepEqual(relaysOnly([{ urls: "stun:stun.example.com" }]), []);
});
test("the real voice library connects without the public address servers that its server names", async () => {
  const { room } = await createVoiceRoom(false);
  const engine = room.engine as unknown as { makeRTCConfiguration(answer?: unknown): { iceServers?: RTCIceServer[]; sdpSemantics?: string } };
  const config = engine.makeRTCConfiguration({ iceServers: [STUN, RELAY] });
  assert.deepEqual(config.iceServers, [RELAY]);
  assert.equal(config.sdpSemantics, "unified-plan", "the rest of the settings stay");
  assert.deepEqual(engine.makeRTCConfiguration({ iceServers: [STUN] }).iceServers, []);
});
test("after a way that did not open, the room may ask every server again", async () => {
  const { room } = await createVoiceRoom(true);
  const engine = room.engine as unknown as { makeRTCConfiguration(answer?: unknown): { iceServers?: RTCIceServer[] } };
  assert.deepEqual(engine.makeRTCConfiguration({ iceServers: [STUN] }).iceServers?.map(server => server.urls), [STUN.urls]);
});
