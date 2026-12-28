import assert from "node:assert/strict";
import type { SpotlightRequest } from "@gammyverse/shared";
import type { Connection, Office } from "./connection.js";
type Scenario = (name: string, run: (office: Office) => Promise<void>) => void;
type Requests = { incoming: SpotlightRequest[]; outgoing: SpotlightRequest[] };
type State = { usernames: string[]; epoch: string };
type Token = { token: string; roomName: string; epoch: string; publish: boolean };
async function people(office: Office) {
  const admin = await office.join("spot_admin", { x: -14, z: -14 });
  const alice = await office.join("spot_alice", { x: -12, z: -14 });
  const bystander = await office.join("spot_bystander", { x: -14, z: 15 });
  await office.setRole("spot_admin", "admin");
  return { admin, alice, bystander };
}
async function invite(admin: Connection, alice: Connection) {
  admin.send("spotlight", { action: "request", targetUsername: "spot_alice" });
  return (await alice.message<Requests>("spotlight-requests", value => value.incoming.some(r => r.fromUsername === "spot_admin"))).incoming[0]!;
}
async function accept(admin: Connection, alice: Connection) {
  const request = await invite(admin, alice);
  alice.send("spotlight", { action: "respond", requestId: request.id, accept: true });
  return alice.message<State>("spotlight-state", value => value.usernames.includes("spot_alice"));
}
function token(reply: { status: number; body: unknown }) {
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  const value = reply.body as Token;
  const claims = JSON.parse(Buffer.from(value.token.split(".")[1]!, "base64url").toString()) as { sub: string; name: string; exp: number; nbf: number; video: { room: string; canPublish: boolean; canPublishSources: string[]; canSubscribe: boolean; canPublishData: boolean } };
  return { value, claims };
}
export function spotlightScenarios(scenario: Scenario) {
  scenario("spotlight consent stays private and enables whole-office speaking with canonical grants", async office => {
    const { admin, alice, bystander } = await people(office);
    const request = await invite(admin, alice);
    bystander.send("spotlight-sync", {});
    assert.deepEqual(await bystander.message<Requests>("spotlight-requests"), { incoming: [], outgoing: [] });
    assert.equal((await office.media("spotlight-token", alice.id, { publish: true })).status, 403);
    bystander.send("spotlight", { action: "respond", requestId: request.id, accept: true });
    assert.deepEqual(await bystander.message("spotlight-error"), { error: "Spotlight command failed." });
    alice.send("spotlight", { action: "respond", requestId: request.id, accept: true });
    const state = await bystander.message<State>("spotlight-state", value => value.usernames.includes("spot_alice"));
    const speak = token(await office.media("spotlight-token", alice.id, { publish: true }));
    const listen = token(await office.media("spotlight-token", bystander.id, {}));
    assert.equal(speak.value.roomName, listen.value.roomName);
    assert.equal(speak.value.epoch, state.epoch);
    assert.equal(speak.value.publish, true);
    assert.equal(speak.claims.name, "spot_alice");
    assert.match(speak.claims.sub, /^spot_alice-[a-f0-9]{16}$/);
    assert.equal(speak.claims.exp - speak.claims.nbf, 60);
    assert.deepEqual(speak.claims.video, { roomJoin: true, room: speak.value.roomName, canPublish: true, canPublishSources: ["microphone", "camera", "screen_share", "screen_share_audio"], canSubscribe: true, canPublishData: false });
    assert.equal(listen.claims.video.canPublish, false);
    assert.deepEqual(listen.claims.video.canPublishSources, []);
  });
  scenario("spotlight stop rotates the audience and a member cannot stop another publisher", async office => {
    const { admin, alice, bystander } = await people(office);
    const first = await accept(admin, alice);
    bystander.send("spotlight", { action: "stop", targetUsername: "spot_alice" });
    assert.deepEqual(await bystander.message("spotlight-error"), { error: "Spotlight command failed." });
    alice.send("spotlight", { action: "stop", targetUsername: "spot_alice" });
    const ended = await bystander.message<State>("spotlight-state", value => value.epoch !== first.epoch && !value.usernames.includes("spot_alice"));
    assert.notEqual(ended.epoch, first.epoch);
    assert.equal((await office.media("spotlight-token", alice.id, { publish: true })).status, 403);
    assert.equal(token(await office.media("spotlight-token", bystander.id, {})).value.epoch, ended.epoch);
  });
  scenario("spotlight responses reread requester roles and membership", async office => {
    const { admin, alice } = await people(office);
    const request = await invite(admin, alice);
    await office.setRole("spot_admin", "user");
    alice.send("spotlight", { action: "respond", requestId: request.id, accept: true });
    assert.deepEqual(await alice.message("spotlight-error"), { error: "Spotlight command failed." });
    assert.equal((await office.media("spotlight-token", alice.id, { publish: true })).status, 403);
    await office.removeMember("spot_alice");
    await alice.closed();
    assert.equal((await office.media("spotlight-token", alice.id, {})).status, 403);
  });
  scenario("spotlight consent survives drop and return while takeover rotates publishing access", async office => {
    const { admin, alice, bystander } = await people(office);
    const before = await accept(admin, alice);
    token(await office.media("spotlight-token", alice.id, { publish: true }));
    await alice.dropAndReturn();
    assert.equal(token(await office.media("spotlight-token", alice.id, { publish: true })).value.epoch, before.epoch);
    const next = await office.join("spot_alice");
    await alice.closed();
    const after = await bystander.message<State>("spotlight-state", value => value.epoch !== before.epoch);
    assert.deepEqual(after.usernames, []);
    assert.equal((await office.media("spotlight-token", next.id, { publish: true })).status, 403);
  });
}
