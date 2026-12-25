import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { connect, createServer, type AddressInfo, type Socket } from "node:net";
import test, { after } from "node:test";
import { getMessageBytes, Protocol } from "@colyseus/core";
import { DEFAULT_CHARACTER_ID } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";
import { STOP_LIMIT_MS } from "./realtimeStop.js";

// The real process: these two rules live in the lines that put it together, which no other test runs.
const skip = SKIP_WITHOUT_DATABASE, ORIGIN = "http://localhost:5173", PASSWORD = "correct-horse-1";
/** Colyseus asks every 3 s and ends a line after two questions without an answer. */
const PINGS_UNANSWERED_MS = 11_000, WORD_EVERY_MS = 500, START_LIMIT_MS = 40_000;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { loginAccount, registerAccount } = await import("../auth/service.js");
const { acceptOfficeInvite, createOffice, createOfficeInvite } = await import("../offices/repository.js");
let office: ChildProcess | undefined;
after(async () => { office?.kill("SIGKILL"); await closeDatabase(); await testDatabase?.remove(); });
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() { const server = createServer().listen(0, "127.0.0.1"); await once(server, "listening"); const { port } = server.address() as AddressInfo; server.close(); await once(server, "close"); return port; }

/** A browser line that never answers a ping, as when the ping waits behind a big download. */
async function lineWithoutPongs(port: number, path: string, cookie: string): Promise<{ socket: Socket; say(data: Uint8Array): void }> {
  const socket = connect(port, "127.0.0.1");
  socket.on("error", () => {});
  await once(socket, "connect");
  socket.write([`GET ${path} HTTP/1.1`, "Host: 127.0.0.1", "Upgrade: websocket", "Connection: Upgrade", `Sec-WebSocket-Key: ${randomBytes(16).toString("base64")}`, "Sec-WebSocket-Version: 13", `Origin: ${ORIGIN}`, `Cookie: ${cookie}`, "", ""].join("\r\n"));
  const [answer] = await once(socket, "data") as [Buffer];
  assert.match(answer.toString("latin1"), /^HTTP\/1\.1 101/);
  socket.resume();
  // One short binary frame; the mask of zeros leaves the data as it is.
  return { socket, say: data => { socket.write(Buffer.concat([Buffer.from([0x82, 0x80 | data.length, 0, 0, 0, 0]), data])); } };
}

test("the running office keeps a line that speaks but answers no ping, and ends soon after the stop signal although a seat is still on its way", { skip, timeout: 120_000 }, async () => {
  await initializeDatabase();
  const cookies: string[] = [];
  for (const name of ["manee", "somchai"]) { await registerAccount(name, PASSWORD); cookies.push(`gv_session=${((await loginAccount(name, PASSWORD)) as { sessionToken: string }).sessionToken}`); }
  await database!.query("UPDATE app_users SET character_id = $1", [DEFAULT_CHARACTER_ID]);
  const { id } = await createOffice("manee", "Garden House"), port = await freePort();
  await acceptOfficeInvite("somchai", (await createOfficeInvite("manee", false, id, undefined, "user")).token);
  office = spawn(process.execPath, ["--import", "tsx", "src/entrypoints/realtime.ts"], { cwd: new URL("../..", import.meta.url), stdio: "ignore", env: { ...process.env, DATABASE_URL: testDatabase!.url, PORT: String(port), CLIENT_ORIGIN: ORIGIN, NODE_ENV: "production", INTERNAL_SERVICE_TOKEN: "t".repeat(40) } });
  const url = `http://127.0.0.1:${port}`, startedAtMs = Date.now();
  while (!await fetch(`${url}/health/ready`).then(reply => reply.ok, () => false)) { assert.ok(Date.now() - startedAtMs < START_LIMIT_MS, "the office did not start"); await sleep(100); }
  const seatOf = async (cookie: string) => {
    const reply = await fetch(`${url}/matchmake/joinOrCreate/office`, { method: "POST", headers: { cookie, origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ officeId: id }) });
    assert.equal(reply.status, 200, await reply.clone().text());
    return await reply.json() as { sessionId: string; roomId: string; processId: string };
  };
  const seat = await seatOf(cookies[0]!), line = await lineWithoutPongs(port, `/${seat.processId}/${seat.roomId}?sessionId=${seat.sessionId}`, cookies[0]!);
  let closed = false;
  line.socket.on("close", () => { closed = true; });
  line.say(Uint8Array.of(Protocol.JOIN_ROOM));
  const word = getMessageBytes.raw(Protocol.ROOM_DATA, "input", { x: 0, z: 0, sprint: false });
  for (let spokenMs = 0; spokenMs < PINGS_UNANSWERED_MS && !closed; spokenMs += WORD_EVERY_MS) { line.say(word); await sleep(WORD_EVERY_MS); }
  assert.equal(closed, false, "a line that brings something is alive");
  const inside = await fetch(`${url}/internal/offices/people`, { method: "POST", headers: { "x-internal-service-token": "t".repeat(40), "content-type": "application/json" }, body: JSON.stringify({ officeId: id }) }).then(reply => reply.json()) as { names: string[]; people: { username: string }[] };
  assert.deepEqual([inside.names.length, inside.people.map(({ username }) => username)], [1, ["manee"]], "one answer serves both who asks for names and who asks where people stand");

  await seatOf(cookies[1]!); // Colyseus waits a minute for this person to open their line.
  const ended = once(office, "exit"), signalledAtMs = Date.now();
  office.kill("SIGTERM");
  assert.equal(await Promise.race([ended.then(() => "ended"), sleep(STOP_LIMIT_MS + 2_000).then(() => "still running")]), "ended", `${Date.now() - signalledAtMs} ms after the signal`);
});
