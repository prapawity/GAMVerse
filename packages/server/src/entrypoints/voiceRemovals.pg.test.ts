import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import test, { after, before, beforeEach } from "node:test";
import { readVoiceAccessEnded, VOICE_ACCESS_ENDED_TOPIC } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

// The real processes with a stand-in for LiveKit. The realtime service is away, as in a restart, except in the restart test.
const skip = SKIP_WITHOUT_DATABASE, ORIGIN = "http://localhost:5173", PASSWORD = "correct-horse-1", TOKEN = "t".repeat(40);
const START_LIMIT_MS = 40_000, AT_ONCE_MS = 1_500, ANSWER_LIMIT_MS = 2_500, CLOSED_PORT = 9;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { loginAccount, registerAccount } = await import("../auth/service.js");
const { acceptOfficeInvite, createOffice, createOfficeInvite } = await import("../offices/repository.js");
const { liveKitIdentity, proximityRoomName } = await import("../media/service.js");
const { zoneRoomName } = await import("../media/zoneMediaDescriptor.js");

const NAMES = ["manee", "somchai", "nok", "keeper"], GROUP = "a".repeat(24), sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const rooms = new Map<string, Set<string>>();
/** A room of an office in another database that shares the LiveKit. */
const FOREIGN = proximityRoomName("abcdef00-0000-4000-8000-000000000001", GROUP);
const told: string[][] = [];
let hanging = false;
const liveKit = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  try { for await (const chunk of request) chunks.push(chunk as Buffer); } catch { return; }
  if (hanging || !chunks.length) return;
  const { room, identity, topic, data } = JSON.parse(Buffer.concat(chunks).toString()) as Record<"room" | "identity" | "topic" | "data", string>, method = request.url!.split("/").at(-1);
  if (method === "RemoveParticipant") rooms.get(room)?.delete(identity);
  if (method === "SendData" && topic === VOICE_ACCESS_ENDED_TOPIC) told.push([room, ...readVoiceAccessEnded(Buffer.from(data, "base64")) ?? []]);
  const answer = method === "ListRooms" ? { rooms: [...rooms.keys()].map(name => ({ name })) } : method === "ListParticipants" ? { participants: [...rooms.get(room) ?? []].map(name => ({ identity: name })) } : {};
  response.setHeader("Content-Type", "application/json"); response.end(JSON.stringify(answer));
});
const processes: ChildProcess[] = [];
const people: Record<string, { cookie: string; identity: string }> = {};
let officeId = "", otherOfficeId = "", api = "", voice: Record<string, string> = {}, talk = "", meeting = "", elsewhere = "";

async function freePort() { const server = createServer().listen(0, "127.0.0.1"); await once(server, "listening"); const { port } = server.address() as AddressInfo; server.close(); await once(server, "close"); return port; }
async function start(entry: "api" | "realtime", env: Record<string, string>) {
  const port = await freePort(), url = `http://127.0.0.1:${port}`, startedAtMs = Date.now();
  processes.push(spawn(process.execPath, ["--import", "tsx", `src/entrypoints/${entry}.ts`], { cwd: new URL("../..", import.meta.url), stdio: "ignore", env: { ...process.env, DATABASE_URL: testDatabase!.url, PORT: String(port), API_PORT: String(port), CLIENT_ORIGIN: ORIGIN, NODE_ENV: "production", INTERNAL_SERVICE_TOKEN: TOKEN, REALTIME_INTERNAL_URL: `http://127.0.0.1:${CLOSED_PORT}`, ...env } }));
  while (!await fetch(`${url}/health/ready`).then(reply => reply.ok, () => false)) { assert.ok(Date.now() - startedAtMs < START_LIMIT_MS, `${entry} did not start`); await sleep(100); }
  return url;
}
const stopAll = () => { for (const child of processes.splice(0)) child.kill("SIGKILL"); };
async function signIn(name: string) { const token = ((await loginAccount(name, PASSWORD)) as { sessionToken: string }).sessionToken; people[name] = { cookie: `gv_session=${token}`, identity: liveKitIdentity(name, token) }; }
const ask = (as: string, method: string, path: string, body?: object) => fetch(api + path, { method, headers: { cookie: people[as]!.cookie, origin: ORIGIN, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
const inside = (room: string) => [...rooms.get(room)!].map(identity => identity.replace(/-[0-9a-f]{16}$/, "")).sort();
async function until(done: () => boolean, message: string) { const startedAtMs = Date.now(); while (!done()) { assert.ok(Date.now() - startedAtMs < AT_ONCE_MS, message); await sleep(20); } }
const addMember = async (name: string, office: string) => acceptOfficeInvite(name, (await createOfficeInvite("manee", false, office, undefined, "user")).token);

before(async () => {
  if (skip) return;
  await initializeDatabase();
  for (const name of NAMES) await registerAccount(name, PASSWORD);
  await database!.query("UPDATE app_users SET is_maintainer = true WHERE username = 'keeper'");
  officeId = (await createOffice("manee", "Garden House")).id; otherOfficeId = (await createOffice("manee", "Beach House")).id;
  await addMember("nok", officeId);
  liveKit.listen(0, "127.0.0.1"); await once(liveKit, "listening");
  const url = `http://127.0.0.1:${(liveKit.address() as AddressInfo).port}`;
  voice = { LIVEKIT_URL: url, LIVEKIT_INTERNAL_URL: url, LIVEKIT_API_KEY: "key", LIVEKIT_API_SECRET: "a-secret-that-is-long-enough-for-tests" };
  talk = proximityRoomName(officeId, GROUP); meeting = zoneRoomName(officeId, GROUP); elsewhere = proximityRoomName(otherOfficeId, GROUP);
});
beforeEach(async () => {
  if (skip) return;
  // A new API each time: the one before still looks after its last removal.
  stopAll(); api = await start("api", voice);
  hanging = false; told.length = 0;
  // The deletion case archives Garden House. Other cases need both test offices to be active.
  await database!.query("UPDATE app_offices SET archived_at = NULL, purge_after = NULL WHERE id = $1 AND archived_at IS NOT NULL", [officeId]);
  await database!.query("UPDATE app_users SET suspended_at = NULL, (password_salt, password_hash) = (SELECT password_salt, password_hash FROM app_users WHERE username = 'nok')");
  for (const name of NAMES) await signIn(name);
  for (const office of [officeId, otherOfficeId]) await database!.query("INSERT INTO app_office_memberships(office_id, username, role) VALUES ($1, 'somchai', 'user') ON CONFLICT DO NOTHING", [office]);
  for (const room of [talk, meeting, elsewhere]) rooms.set(room, new Set(["manee", "somchai", "keeper"].map(name => people[name]!.identity)));
  rooms.get(talk)!.add(people.nok!.identity); rooms.set(FOREIGN, new Set([people.somchai!.identity]));
});
after(async () => { stopAll(); liveKit.closeAllConnections(); liveKit.close(); await closeDatabase(); await testDatabase?.remove(); });

test("a removed member is out of the voice rooms at once while the office restarts, stays out, and everybody else talks on", { skip, timeout: 60_000 }, async () => {
  assert.equal((await ask("nok", "DELETE", `/offices/${officeId}/members/somchai`)).status, 403);
  await sleep(300); assert.ok(inside(talk).includes("somchai"), "a refused removal takes nobody out");
  assert.equal((await ask("manee", "DELETE", `/offices/${officeId}/members/somchai`)).status, 200);
  await until(() => !inside(talk).includes("somchai") && !inside(meeting).includes("somchai"), "still in the voice room");
  assert.deepEqual([inside(talk), inside(meeting), inside(elsewhere)], [["keeper", "manee", "nok"], ["keeper", "manee"], ["keeper", "manee", "somchai"]]);
  await until(() => told.length >= 2, "the others were not told");
  assert.deepEqual(told.sort(), [talk, meeting].map(room => [room, people.somchai!.identity]).sort(), "the others stop sending to that person");
  rooms.get(talk)!.add(people.somchai!.identity); await until(() => !inside(talk).includes("somchai"), "the old ticket opens the room again");
});

test("a new password ends voice for the old sign-ins in every office, not for the new one", { skip, timeout: 60_000 }, async () => {
  const old = people.somchai!.identity;
  const reply = await ask("somchai", "POST", "/auth/password/change", { currentPassword: PASSWORD, newPassword: "correct-horse-2" });
  assert.equal(reply.status, 200, await reply.text());
  const { sessionToken } = await loginAccount("somchai", "correct-horse-2") as { sessionToken: string }; rooms.get(talk)!.add(liveKitIdentity("somchai", sessionToken));
  await until(() => ![talk, meeting, elsewhere].some(room => rooms.get(room)!.has(old)), "still in a voice room");
  await sleep(1_200); assert.deepEqual([inside(talk).includes("somchai"), inside(elsewhere)], [true, ["keeper", "manee"]]);
});

test("a paused account is out of voice, also when the realtime service does not answer", { skip, timeout: 60_000 }, async () => {
  assert.equal((await ask("keeper", "PATCH", "/maintainer/users/somchai/suspension", { suspended: true })).status, 503, "the open office was not reached, and that is said");
  await until(() => ![talk, meeting, elsewhere].some(room => inside(room).includes("somchai")), "still in a voice room");
  assert.deepEqual(inside(FOREIGN), ["somchai"], "an office of another database is not ours to judge");
});

test("the removal is answered as fast as ever when LiveKit does not answer, and is made good when it does", { skip, timeout: 60_000 }, async () => {
  hanging = true; const startedAtMs = Date.now();
  assert.equal((await ask("manee", "DELETE", `/offices/${officeId}/members/somchai`)).status, 200);
  assert.ok(Date.now() - startedAtMs < ANSWER_LIMIT_MS, `${Date.now() - startedAtMs} ms`);
  await sleep(2_500); hanging = false; await sleep(3_500);
  assert.deepEqual(inside(talk), ["keeper", "manee", "nok"]);
});

test("a deleted office has nobody in its voice rooms", { skip, timeout: 60_000 }, async () => {
  assert.equal((await ask("manee", "DELETE", `/offices/${officeId}`)).status, 200);
  await until(() => inside(talk).length + inside(meeting).length === 0, "still in the voice room");
  assert.deepEqual(inside(elsewhere), ["keeper", "manee", "somchai"]);
});

test("a realtime service that has just started takes out who lost access while it was away, when no API did", { skip, timeout: 90_000 }, async () => {
  stopAll();
  await database!.query("DELETE FROM app_office_memberships WHERE username = 'somchai' AND office_id = $1", [otherOfficeId]);
  await start("realtime", voice);
  await until(() => !inside(elsewhere).includes("somchai"), "still in the voice room");
  assert.deepEqual(inside(elsewhere), ["keeper", "manee"]);
});

test("ordinary sign-out ends only that sign-in's voice in every office while realtime is away", { skip, timeout: 60_000 }, async () => {
  const old = { ...people.somchai! };
  const other = (await loginAccount("somchai", PASSWORD)) as { sessionToken: string };
  const otherIdentity = liveKitIdentity("somchai", other.sessionToken);
  for (const room of [talk, meeting, elsewhere]) rooms.get(room)!.add(otherIdentity);
  const response = await ask("somchai", "POST", "/auth/logout");
  assert.equal(response.status, 204);
  assert.match(response.headers.get("set-cookie") ?? "", /gv_session=;/);
  await until(() => ![talk, meeting, elsewhere].some((room) => rooms.get(room)!.has(old.identity)), "signed-out voice stayed connected");
  for (const room of [talk, meeting, elsewhere]) assert.ok(rooms.get(room)!.has(otherIdentity), "another sign-in still has access");
  assert.equal((await ask("somchai", "GET", "/auth/me")).status, 401);
  assert.equal((await ask("somchai", "POST", "/auth/logout")).status, 204, "repeating sign-out with the ended cookie stays safe");
});
