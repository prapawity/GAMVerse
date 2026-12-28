import { execFile, spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { access } from "node:fs/promises";
import { promisify } from "node:util";
import { createServer } from "node:http";
import { resolve } from "node:path";
import type { TestContext } from "node:test";
import { Client, Pool, type ClientConfig } from "pg";
import express from "express";
import { DEFAULT_CHARACTER_ID, type ChatMessage, type ChatThreadSummary } from "@gammyverse/shared";
import { finishedOfficeMapEndpoint } from "../../entrypoints/finishedOfficeMapEndpoint.js";
import { tokenHash } from "../../infra/tokenHash.js";
import type { Connection, Office } from "./connection.js";
import { observe } from "./connection.js";
import { socketConnection } from "./socketConnection.js";
import { contractMap, decoration } from "./officeServer.js";

const ORIGIN = "http://localhost:5173";
const TOKEN = randomUUID();
const START_LIMIT_MS = 30_000;
const PROCESS_STOP_LIMIT_MS = 6_000;
// Capture before the Node fixture sets PGDATABASE for its mocked database.
const suppliedEnvironment = { ...process.env };
const adminConfig: ClientConfig = suppliedEnvironment.GAMVERSE_TEST_DATABASE_URL
  ? { connectionString: suppliedEnvironment.GAMVERSE_TEST_DATABASE_URL }
  : { host: suppliedEnvironment.PGHOST, port: Number(suppliedEnvironment.PGPORT ?? 5432),
    user: suppliedEnvironment.PGUSER, password: suppliedEnvironment.PGPASSWORD,
    database: suppliedEnvironment.PGDATABASE ?? "postgres" };
const configured = Boolean(suppliedEnvironment.GAMVERSE_TEST_DATABASE_URL || suppliedEnvironment.PGHOST || suppliedEnvironment.PGDATABASE);

export interface RustOffice extends Office {
  chatHistory(username: string, scope: "office" | "dm", target?: string, before?: string): Promise<ChatMessage[]>;
  chatThreads(username: string): Promise<ChatThreadSummary[]>;
  chatRead(username: string, thread: string, lastReadId: string): Promise<void>;
  chatActivity(username: string): Promise<{ id: string; scope: "office" | "dm"; recipientUsername?: string }[]>;
  holdChatWrites(): Promise<{ release(): Promise<void>; waiting(): Promise<boolean> }>;
  nodeChat(sender: string, text: string, recipient?: string): Promise<{ id: string; createdAt: string }>;

  activity(username: string): Promise<string[]>;
  diagnostics(): string;
}

export async function startRustOfficeServer(): Promise<{ skip: string } | {
  skip?: undefined; stop(): Promise<void>; office(t: TestContext): RustOffice;
  terminate(): Promise<{ code: number | null; signal: NodeJS.Signals | null; diagnostics: string }>;
}> {
  if (!configured) return { skip: "needs PG* variables or GAMVERSE_TEST_DATABASE_URL for a throwaway PostgreSQL database" };
  // These import infra/db, which must first see the Node fixture's mock configuration.
  const { jsonBodyParser } = await import("../../http/middleware.js");
  const { readFinishedOfficeMap } = await import("../finishedOfficeMap.js");
  const { chatHistory, persistChatMessage } = await import("../chatRepository.js");
  const { listChatThreads, markChatRead } = await import("../chatReads.js");
  const { listChatActivity } = await import("../chatActivity.js");
  const { getOfficeRole } = await import("../repository.js");
  const binary = resolve(suppliedEnvironment.CARGO_TARGET_DIR ?? "../../rust/target", "debug/office-server");
  try { await access(binary); } catch { return { skip: `needs the built Rust binary at ${binary}` }; }
  const name = `gamverse_rust_${process.pid}_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({ ...adminConfig, connectionTimeoutMillis: 5_000 });
  let store: Pool | undefined, child: ChildProcess | undefined;
  let diagnostics = "";
  let created = false;
  const app: any = express(), http = createServer(app);
  async function terminate() {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "close");
      child.kill("SIGTERM");
      const timer = setTimeout(() => child?.kill("SIGKILL"), PROCESS_STOP_LIMIT_MS);
      await exited.finally(() => clearTimeout(timer));
    }
    return { code: child?.exitCode ?? null, signal: child?.signalCode ?? null, diagnostics };
  }
  async function stop() {
    await terminate();
    if (http.listening) { http.close(); await once(http, "close"); }
    await store?.end();
    if (created) await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
    await admin.end();
  }
  try {
    await admin.connect();
    // The identifier consists exclusively of a fixed prefix, decimal pid and hex UUID.
    await admin.query(`CREATE DATABASE "${name}"`);
    created = true;
    const databaseConfig: ClientConfig = { ...adminConfig, connectionString: undefined, database: name };
    if (adminConfig.connectionString) {
      const url = new URL(adminConfig.connectionString);
      url.pathname = `/${name}`;
      databaseConfig.connectionString = url.href;
    }
    store = new Pool({ ...databaseConfig, max: 2, connectionTimeoutMillis: 5_000 });
    // pool.end() can resolve before the server closes a backend, and the forced drop then reports to that client.
    store.on("error", () => {});
    store.on("connect", client => { client.on("error", () => {}); });
    const testEnvironment = { ...suppliedEnvironment, DATABASE_URL: databaseConfig.connectionString ?? "", PGDATABASE: name };
    // Run the existing Node initializer in isolation. The Node room fixture mocks infra/db in this process.
    await promisify(execFile)(process.execPath, ["--import", "tsx", "--input-type=module", "--eval", `
      import { database, initializeDatabase, closeDatabase } from "./src/infra/db.ts";
      try {
        const { rows } = await database.query("SELECT current_database() AS name");
        if (rows[0]?.name !== process.env.PGDATABASE) throw new Error("Expected the disposable contract database");
        await initializeDatabase();
      } finally { await closeDatabase(); }
    `], { env: testEnvironment, timeout: START_LIMIT_MS });
    app.post("/internal/offices/finished-map", jsonBodyParser({ methods: ["POST"], maxBytes: 8_192 }),
      finishedOfficeMapEndpoint(TOKEN, id => readFinishedOfficeMap(store!, id)));
    await new Promise<void>((accept, reject) => {
      http.once("error", reject);
      http.listen(0, "127.0.0.1", () => { http.off("error", reject); accept(); });
    });
    const address = http.address();
    if (!address || typeof address === "string") throw new Error("Missing finished map listener");
    const reservation = createServer();
    await new Promise<void>((accept, reject) => {
      reservation.once("error", reject);
      reservation.listen(0, "127.0.0.1", () => { reservation.off("error", reject); accept(); });
    });
    const reserved = reservation.address();
    if (!reserved || typeof reserved === "string") throw new Error("Missing Rust listener reservation");
    const port = reserved.port;
    reservation.close();
    await once(reservation, "close");
    child = spawn(binary, [], { stdio: ["ignore", "pipe", "pipe"], env: {
      ...testEnvironment,
      PORT: String(port), CLIENT_ORIGIN: ORIGIN, NODE_ENV: "test", OFFICE_PROTOCOL: "all",
      FINISHED_MAP_URL: `http://127.0.0.1:${address.port}/internal/offices/finished-map`,
      OFFICE_TEST_PING_MS: "250", INTERNAL_SERVICE_TOKEN: TOKEN,
      LIVEKIT_URL: "ws://127.0.0.1", LIVEKIT_API_KEY: "test", LIVEKIT_API_SECRET: "test",
    } });
    child.stdout?.on("data", chunk => { diagnostics = (diagnostics + String(chunk)).slice(-16_384); });
    child.stderr?.on("data", chunk => { diagnostics = (diagnostics + String(chunk)).slice(-16_384); });
    let processError: Error | undefined;
    child.on("error", error => { processError = error; });
    const endpoint = `http://127.0.0.1:${port}`, began = Date.now();
    while (!await fetch(`${endpoint}/health/ready`).then(response => response.ok, () => false)) {
      if (processError) throw processError;
      if (child.exitCode !== null || Date.now() - began >= START_LIMIT_MS) throw new Error(`Rust process did not become ready\n${diagnostics}`);
      await new Promise(accept => setTimeout(accept, 50));
    }
    const control = async (path: string, body: unknown) => {
      const response = await fetch(`${endpoint}/internal/${path}`, { method: "POST",
        headers: { "content-type": "application/json", "x-internal-service-token": TOKEN }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error(`Rust control ${path} failed with ${response.status}`);
    };
    return { stop, terminate, office(t) {
      const officeId = randomUUID(), prefix = randomUUID().replaceAll("-", "").slice(0, 12);
      const connections: Connection[] = [];
      const cookies = new Map<string, string>();
      const initialized = (async () => {
        await store!.query("INSERT INTO app_users(username,password_salt,password_hash,character_id) VALUES ($1,$2,$3,$4)", [`o_${prefix}`, "0".repeat(32), "0".repeat(128), DEFAULT_CHARACTER_ID]);
        await store!.query("INSERT INTO app_offices(id,name,owner_username) VALUES ($1,'Contract office',$2)", [officeId, `o_${prefix}`]);
        await store!.query("INSERT INTO app_office_map_layouts(office_id,config) VALUES ($1,$2)", [officeId, contractMap(1)]);
      })();
      const accounts = new Set<string>();
      t.after(async () => { await Promise.all(connections.map(person => person.leave())); });
      return {
        diagnostics: () => diagnostics,
        async chatHistory(username, scope, target, before) {
          return chatHistory(username, officeId, scope, target, before, store!, (user, id) => getOfficeRole(user, id, false, store!));
        },
        async chatThreads(username) {
          return listChatThreads(username, officeId, store!, (user, id) => getOfficeRole(user, id, false, store!));
        },
        async chatRead(username, thread, lastReadId) {
          await markChatRead(username, officeId, { thread, lastReadId }, store!, (user, id) => getOfficeRole(user, id, false, store!));
        },
        async chatActivity(username) {
          return listChatActivity(username, officeId, store!, (user, id) => getOfficeRole(user, id, false, store!));
        },
        async holdChatWrites() {
          const client = await store!.connect();
          try {
            await client.query("BEGIN");
            await client.query("SET LOCAL statement_timeout = '4s'");
            await client.query("SET LOCAL idle_in_transaction_session_timeout = '15s'");
            await client.query("LOCK TABLE app_office_chat_messages IN ACCESS EXCLUSIVE MODE");
          } catch (error) { await client.query("ROLLBACK").catch(() => {}); client.release(); throw error; }
          let released = false;
          const release = async () => { if (released) return; released = true; try { await client.query("ROLLBACK"); } finally { client.release(); } };
          t.after(release);
          return { release, async waiting() {
            const { rows } = await store!.query<{ waiting: boolean }>("SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND query LIKE 'INSERT INTO app_office_chat_messages%') AS waiting");
            return rows[0]?.waiting === true;
          } };
        },
        async nodeChat(sender, text, recipient) {
          return persistChatMessage({ id: "", officeId, scope: recipient ? "dm" : "office", senderUsername: sender,
            ...(recipient && { recipientUsername: recipient }), text, createdAt: "" }, store!);
        },
        async setNickname(username, nickname) {
          await store!.query("UPDATE app_users SET nickname=$2 WHERE username=$1", [username, nickname]);
        },
        async activity(username) {
          const { rows } = await store!.query<{ activity_type: string }>(
            "SELECT activity_type FROM app_office_activity WHERE office_id=$1 AND actor_username=$2 ORDER BY id",
            [officeId, username],
          );
          return rows.map(row => row.activity_type);
        },
        async join(name, lastPosition, comeback, options = {}) {
          await initialized;
          // Keep the public username asserted by scenarios and separate offices by membership.
          if (!accounts.has(name)) {
            await store!.query("INSERT INTO app_users(username,password_salt,password_hash,character_id) VALUES ($1,$2,$3,$4) ON CONFLICT (username) DO NOTHING", [name, "0".repeat(32), "0".repeat(128), DEFAULT_CHARACTER_ID]);
            if (name !== "visitor") await store!.query("INSERT INTO app_office_memberships(office_id,username) VALUES ($1,$2)", [officeId, name]);
            if (name === "desk_speaker") await store!.query(
              "INSERT INTO app_office_desks(office_id,zone_id,owner_username) VALUES ($1,'desk',$2)", [officeId, name]);
            accounts.add(name);
          }
          const token = randomUUID();
          await store!.query("INSERT INTO app_sessions(username,token_hash,expires_at) VALUES ($1,$2,now()+interval '1 day')", [name, tokenHash(token)]);
          const connection = await socketConnection(endpoint, {
            origin: options.origin ?? ORIGIN, ...(!options.noCookie && { cookie: `gv_session=${token}` }),
          }, { officeId, tab: randomUUID(), lastPosition, mapByHttp: options.mapByHttp, ...(comeback && { comeback: true as const }) });
          connections.push(connection);
          cookies.set(name, token);
          cookies.set(connection.id, token);
          await observe("Rust own avatar", () => connection.person()?.presence === "online" ? true : undefined);
          return connection;
        },
        async media(path, identity, body) {
          const token = cookies.get(identity);
          const response = await fetch(`${endpoint}/media/${path}`, { method: "POST", headers: {
            "content-type": "application/json", ...(token && { cookie: `gv_session=${token}` }),
          }, body: JSON.stringify(path === "problem" ? body : { officeId, ...body }) });
          return { status: response.status, body: response.status === 204 ? undefined : await response.json() };
        },
        async notifyBookings(username, allOffices) { await control("members/bookings", { username, ...(!allOffices && { officeId }) }); },
        async setRole(username, role) {
          await store!.query("UPDATE app_office_memberships SET role=$3 WHERE office_id=$1 AND username=$2", [officeId, username, role]);
          await control("members/recheck", { officeId, username });
        },
        async removeMember(username) {
          await store!.query("DELETE FROM app_office_memberships WHERE office_id=$1 AND username=$2", [officeId, username]);
          await control("members/recheck", { officeId, username });
        },
        async deskFence(body) {
          const response = await fetch(`${endpoint}/internal/offices/desk-assignment`, { method: "POST", headers: {
            "content-type": "application/json", "x-internal-service-token": TOKEN,
          }, body: JSON.stringify({ officeId, ...body }) });
          return { status: response.status, body: response.status === 204 ? undefined : await response.json() };
        },
        async deskId() {
          await initialized;
          const { rows } = await store!.query<{ id: string }>("SELECT id FROM app_office_desks WHERE office_id=$1 AND zone_id='desk' AND retired_at IS NULL", [officeId]);
          if (!rows[0]) throw new Error("Missing contract desk");
          return rows[0].id;
        },
        async assignDesk(owner) {
          await store!.query("UPDATE app_office_desks SET owner_username=$2 WHERE office_id=$1 AND zone_id='desk' AND retired_at IS NULL", [officeId, owner]);
          await store!.query("UPDATE app_office_map_layouts SET desks_version=desks_version+1 WHERE office_id=$1", [officeId]);
          await control("offices/map", { officeId });
        },
        async moveMeeting() {
          const config = contractMap(1);
          Object.assign(config.layout.zones[0]!, { x: 22, z: 10 });
          await store!.query("UPDATE app_office_map_layouts SET config=$2,config_version=config_version+1 WHERE office_id=$1", [officeId, config]);
          await control("offices/map", { officeId });
        },
        async clearFurniture() {
          await store!.query("INSERT INTO app_office_props(office_id,props,config_version) VALUES ($1,'[]'::jsonb,1)", [officeId]);
          await control("offices/map", { officeId });
        },
        async moveDecoration() {
          const config = contractMap(1);
          config.layout.props.push({ ...decoration });
          await store!.query("INSERT INTO app_office_props(office_id,props,config_version) VALUES ($1,$2,1) ON CONFLICT(office_id) DO UPDATE SET props=EXCLUDED.props,config_version=app_office_props.config_version+1", [officeId, JSON.stringify(config.layout.props)]);
          await control("offices/map", { officeId });
        },
        async addWall() {
          await store!.query("UPDATE app_office_map_layouts SET config=$2,config_version=config_version+1 WHERE office_id=$1", [officeId, contractMap(2)]);
          await control("offices/map", { officeId });
        },
      };
    } };
  } catch (error) {
    await stop();
    if ((error as NodeJS.ErrnoException).code === "EPERM") return { skip: "sandbox denied a loopback listener or PostgreSQL access (EPERM)" };
    throw error;
  }
}
