import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import type { ConversationSnapshot } from "@gammyverse/shared";
import type { Connection, Office } from "./connection.js";
type Scenario = (name: string, run: (office: Office) => Promise<void>) => void;
type Reply = { status: number; body: unknown };
type Token = { token: string; roomName: string; groupId?: string };
type Claims = { sub: string; name: string; nbf: number; exp: number; video: { room: string; roomJoin: boolean; canPublish: boolean; canPublishSources: string[]; canSubscribe: boolean; canPublishData: boolean } };
async function snapshot(line: Connection, kind: "proximity" | "meeting") {
  line.send("conversation-snapshot-request", {});
  return line.message<ConversationSnapshot>("conversation-snapshot", value => value.conversation?.kind === kind);
}
function binding(value: ConversationSnapshot) {
  return { conversationId: value.conversation!.id, conversationGeneration: value.conversation!.mediaTarget.generation, roomIncarnationId: value.roomIncarnationId };
}
function token(reply: Reply) {
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  const value = reply.body as Token;
  assert.equal(typeof value.token, "string");
  return { value, claims: JSON.parse(Buffer.from(value.token.split(".")[1]!, "base64url").toString()) as Claims };
}
async function neighbors(office: Office) {
  const alice = await office.join("voice_alice", { x: -14, z: -14 });
  const bob = await office.join("voice_bob", { x: -12, z: -14 });
  return { alice, bob, current: await snapshot(alice, "proximity") };
}
export function mediaScenarios(scenario: Scenario) {
  scenario("a connection check issues a separate matched speaker and listener pair and limits repeat checks", async office => {
    const line = await office.join(`check_${randomUUID().slice(0, 8)}`);
    const invalid = await office.media("check", line.id, { extra: true });
    assert.equal(invalid.status, 400);
    const rooms = new Set<string>();
    for (let i = 0; i < 3; i++) {
      const reply = await office.media("check", line.id, {});
      assert.equal(reply.status, 200);
      const pair = reply.body as { speak: string; listen: string; voiceAnswers: boolean | null };
      assert.ok(pair.voiceAnswers === null || typeof pair.voiceAnswers === "boolean");
      const decode = (ticket: string) => JSON.parse(Buffer.from(ticket.split(".")[1]!, "base64url").toString()) as Claims;
      const speak = decode(pair.speak), listen = decode(pair.listen);
      assert.equal(speak.video.room, listen.video.room);
      assert.match(speak.video.room, /^check-/);
      rooms.add(speak.video.room);
      assert.deepEqual([speak.sub, speak.video.canPublish, speak.video.canSubscribe, speak.exp - speak.nbf], ["speak", true, false, 60]);
      assert.deepEqual([listen.sub, listen.video.canPublish, listen.video.canSubscribe, listen.exp - listen.nbf], ["listen", false, true, 60]);
    }
    assert.equal(rooms.size, 3);
    assert.equal((await office.media("check", line.id, {})).status, 429);
  });
  scenario("voice reports require a session and reject identifying fields and excess submissions", async office => {
    const line = await office.join(`report_${randomUUID().slice(0, 8)}`);
    const report = { reason: "no-sound", way: "udp", browser: "chrome" };
    assert.equal((await office.media("problem", "missing", report)).status, 401);
    assert.equal((await office.media("problem", line.id, { ...report, username: "voice_problem" })).status, 400);
    for (let i = 0; i < 6; i++) assert.equal((await office.media("problem", line.id, report)).status, 204);
    assert.equal((await office.media("problem", line.id, report)).status, 429);
  });
  scenario("spatial voice tokens bind canonical identity room grants and ttl", async office => {
    const { alice, current } = await neighbors(office);
    for (const mode of ["join", "listen"] as const) {
      const { value, claims } = token(await office.media("proximity-token", alice.id, { ...binding(current), mode }));
      assert.equal(value.groupId, current.conversation!.mediaTarget.id);
      assert.equal(claims.name, "voice_alice");
      assert.equal(claims.sub, current.conversation!.members.find(member => member.username === "voice_alice")!.mediaIdentity);
      assert.equal(claims.exp - claims.nbf, 60);
      assert.deepEqual(claims.video, { roomJoin: true, room: value.roomName, canPublish: mode === "join", canPublishSources: mode === "join" ? ["microphone", "camera", "screen_share", "screen_share_audio"] : [], canSubscribe: true, canPublishData: false });
    }
    const meeting = await office.join("voice_meeting", { x: 12, z: 0 });
    const inside = await snapshot(meeting, "meeting");
    const { claims } = token(await office.media("meeting-token", meeting.id, { ...binding(inside), roomKey: "studio" }));
    assert.equal(claims.exp - claims.nbf, 300);
    assert.match(claims.video.room, /^office-.+-zone-[a-f0-9]{24}$/);
    assert.equal(claims.name, "voice_meeting");
  });
  scenario("voice tokens reject outsiders malformed requests and stale conversation bindings", async office => {
    const { alice, current } = await neighbors(office);
    const outsider = await office.join("voice_outsider", { x: -14, z: 16 });
    assert.equal((await office.media("proximity-token", outsider.id, binding(current))).status, 403);
    for (const change of [{ conversationId: "other" }, { conversationGeneration: current.conversation!.mediaTarget.generation + 1 }, { roomIncarnationId: "retired" }]) {
      const refused = await office.media("proximity-token", alice.id, { ...binding(current), ...change });
      assert.equal(refused.status, 403);
      assert.deepEqual(refused.body, { error: "Conversation access changed." });
    }
    assert.equal((await office.media("meeting-token", alice.id, { roomKey: "studio" })).status, 403);
    assert.equal((await office.media("private-token", alice.id, { zoneId: "desk" })).status, 403);
    assert.equal((await office.media("proximity-token", alice.id, { mode: "off" })).status, 400);
    assert.equal((await office.media("proximity-token", alice.id, { conversationId: "partial" })).status, 400);
    const emptySpotlight = token(await office.media("spotlight-token", alice.id, {}));
    assert.equal(emptySpotlight.claims.video.canPublish, false);
    assert.deepEqual(emptySpotlight.claims.video.canPublishSources, []);
    assert.equal(emptySpotlight.claims.exp - emptySpotlight.claims.nbf, 60);
    assert.match(emptySpotlight.value.roomName, /^office-.+-spotlight-[a-f0-9]{24}$/);
    assert.equal((await office.media("spotlight-token", alice.id, { publish: true })).status, 403);
  });
  scenario("takeover and membership removal immediately deny old voice grants", async office => {
    const { alice, current } = await neighbors(office);
    token(await office.media("proximity-token", alice.id, binding(current)));
    const next = await office.join("voice_alice");
    await alice.closed();
    assert.equal((await office.media("proximity-token", alice.id, {})).status, 403);
    const active = await snapshot(next, "proximity");
    token(await office.media("proximity-token", next.id, binding(active)));
    await office.removeMember("voice_alice");
    await next.closed();
    assert.equal((await office.media("proximity-token", next.id, binding(active))).status, 403);
    assert.equal((await office.media("meeting-token", next.id, { roomKey: "studio" })).status, 403);
    assert.equal((await office.media("check", next.id, {})).status, 403);
  });
  scenario("voice moderation rereads roles and refuses foreign targets and self commands", async office => {
    const { alice } = await neighbors(office);
    await office.join("voice_outsider", { x: -14, z: 16 });
    assert.equal((await office.media("moderate", alice.id, { source: "camera", targetUsername: "voice_alice" })).status, 400);
    assert.equal((await office.media("moderate", alice.id, { source: "microphone", targetUsername: "voice_outsider" })).status, 403);
    await office.setRole("voice_alice", "admin");
    await office.setRole("voice_alice", "user");
    const refused = await office.media("moderate", alice.id, { source: "microphone", all: true });
    assert.equal(refused.status, 403);
    assert.deepEqual(refused.body, { error: "The target is no longer in your voice zone or your access changed." });
  });
}
