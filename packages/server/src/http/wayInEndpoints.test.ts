import assert from "node:assert/strict";
import test from "node:test";
import { ENTRY_REFUSAL } from "@gammyverse/shared";
import { DeadLinkError } from "../offices/entryLinks.js";
import { namesInside, readPeopleInside } from "../offices/peopleInside.js";
import { LOOKS_PER_ADDRESS, registerEntryLinkEndpoints } from "./entryLinkEndpoints.js";
import { registerHelpContactEndpoint } from "./helpContactEndpoint.js";
import { errorMessage, type HttpRequest, type HttpResponse } from "./middleware.js";
import { registerPasswordResetEndpoints, RESET_TRIES_PER_ADDRESS } from "./passwordResetEndpoints.js";
import { registerSessionEndpoints } from "./sessionEndpoints.js";
import { registerPasswordRecoveryEndpoints, RECOVERY_REQUESTS_PER_ADDRESS } from "./passwordRecoveryEndpoints.js";
import { readFileSync } from "node:fs";
import { originGuard } from "./middleware.js";

test("API liveness responds to allowed browser origins and keeps anonymous probes working", () => {
  const source = readFileSync(new URL("../entrypoints/api.ts", import.meta.url), "utf8");
  const paths = source.match(/originGuard\(clientOrigins, \[([^\]]+)\]/)?.[1]?.match(/"[^"]+"/g)?.map(value => JSON.parse(value) as string) ?? [];
  const guard = originGuard(new Set(["https://app.test"]), paths, ["GET", "OPTIONS"]);
  for (const origin of [undefined, "https://app.test"]) {
    const headers: Record<string, string> = {};
    let next = false;
    guard({ headers: { origin }, method: "GET", path: "/health/live" } as unknown as HttpRequest,
      { setHeader: (key: string, value: string) => { headers[key] = value; } } as HttpResponse, () => { next = true; });
    assert.equal(next, true);
    assert.equal(headers["Access-Control-Allow-Origin"], origin);
  }
});

test("recovery requests give the same accepted answer and protect the maintainer inbox", async () => {
  const seen: string[] = [];
  const call = server(app => registerPasswordRecoveryEndpoints(app, {
    session: async () => null,
    request: async username => { seen.push(String(username)); },
    list: async () => { throw new Error("must not read inbox without authorization"); },
  }));
  for (const username of ["somsri", "unknown-user"]) assert.deepEqual(await call("POST /auth/password/recovery-requests", { username }), { status: 202, body: { ok: true } });
  assert.deepEqual(seen, ["somsri", "unknown-user"]);
  assert.equal((await call("POST /auth/password/recovery-requests", { username: "!" })).status, 400);
  assert.equal((await call("GET /maintainer/password-recovery-requests")).status, 403);
  for (let index = 3; index < RECOVERY_REQUESTS_PER_ADDRESS; index++) await call("POST /auth/password/recovery-requests", { username: "somsri" });
  assert.equal((await call("POST /auth/password/recovery-requests", { username: "somsri" })).status, 429);
});

test("only maintainers can read pending password requests", async () => {
  for (const role of ["user", "maintainer"]) {
    let reads = 0;
    const call = server(app => registerPasswordRecoveryEndpoints(app, {
      session: async () => ({ username: "keeper", role }) as never,
      list: async () => { reads++; return [{ username: "somsri", requestedAt: "2026-12-27T00:00:00.000Z" }]; },
    }));
    assert.equal((await call("GET /maintainer/password-recovery-requests")).status, role === "maintainer" ? 200 : 403);
    assert.equal(reads, role === "maintainer" ? 1 : 0);
  }
});

console.error = () => {};
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
function server(register: (app: Record<"get" | "post" | "patch", (path: string, handler: Handler) => void>) => void) {
  const handlers = new Map<string, Handler>(), add = (method: string) => (path: string, handler: Handler) => { handlers.set(`${method} ${path}`, handler); };
  register({ get: add("GET"), post: add("POST"), patch: add("PATCH") });
  return async (key: string, body: Record<string, unknown> = {}, address = "10.0.0.1") => {
    const out = { status: 200, body: undefined as unknown };
    const response = { status(code: number) { out.status = code; return this; }, json(value: unknown) { out.body = value; }, setHeader() {}, cookie() { return this; } } as unknown as HttpResponse;
    await handlers.get(key)!({ body, params: { username: "somsri" }, header: () => undefined, socket: { remoteAddress: address } } as unknown as HttpRequest, response);
    return out;
  };
}
const databaseError = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5432"), { code: "ECONNREFUSED" });

test("looking at an invitation needs no sign-in and has a limit that a whole office does not reach", async () => {
  const seen: unknown[][] = [];
  const call = server((app) => registerEntryLinkEndpoints(app, { session: async () => null, look: async (...args) => { seen.push(args); return { valid: true, officeName: "Garden House", inviterName: null }; } }));
  assert.deepEqual(await call("POST /office-invites/look", { kind: "share", token: "t" }), { status: 200, body: { valid: true, officeName: "Garden House", inviterName: null } });
  assert.deepEqual(seen[0], [{ kind: "share", token: "t" }]);
  assert.ok(LOOKS_PER_ADDRESS >= 200, "100 people behind one address, some of them twice");
  for (let i = 1; i < LOOKS_PER_ADDRESS; i++) await call("POST /office-invites/look");
  assert.equal((await call("POST /office-invites/look")).status, 429);
  assert.equal((await call("POST /office-invites/look", {}, "10.0.0.2")).status, 200);
  for (const path of ["/office-invites/accept", "/office-invites/share-links/accept"]) assert.equal((await call(`POST ${path}`)).status, 401);
});

test("a dead link says so with a reason, and a broken database is not a dead link", async () => {
  for (const [path, action] of [["/office-invites/accept", "acceptInvite"], ["/office-invites/share-links/accept", "acceptShareLink"]] as const) {
    const answer = (failure: Error) => server((app) => registerEntryLinkEndpoints(app, { session: async () => ({ username: "alice" }), [action]: async () => { throw failure; } }))(`POST ${path}`, { token: "t" });
    const dead = await answer(new DeadLinkError());
    assert.deepEqual([dead.status, (dead.body as { reason: string }).reason], [410, ENTRY_REFUSAL.deadLink]);
    assert.deepEqual(await answer(databaseError), { status: 503, body: { error: "This did not work. Try again." } });
  }
});

test("the page for a new password learns whose link it is, and a dead link gives the same short answer for every reason", async () => {
  const call = server((app) => registerPasswordResetEndpoints(app, { look: async (token) => token === "good" ? { username: "somsri" } : null, complete: (async () => ({ username: "somsri" })) as never }));
  assert.deepEqual(await call("POST /auth/password/reset/look", { token: "good" }), { status: 200, body: { valid: true, username: "somsri" } });
  for (const token of ["used", undefined]) assert.deepEqual(await call("POST /auth/password/reset/look", { token }), { status: 200, body: { valid: false } });
  assert.deepEqual(await call("POST /auth/password/reset", { token: "good", password: "correct-horse-1" }), { status: 200, body: { ok: true, username: "somsri" } });
  for (let i = 4; i < RESET_TRIES_PER_ADDRESS; i++) await call("POST /auth/password/reset/look");
  assert.equal((await call("POST /auth/password/reset")).status, 429, "looking and setting share the tries");
});

test("only maintainers make links for a new password or write the contact", async () => {
  const saved: unknown[] = [], audited: string[] = [];
  const as = (role: string | null) => server((app) => {
    const session = async () => (role ? { username: "me", role } : null);
    registerPasswordResetEndpoints(app, { session, create: (async () => ({ token: "t", expiresAt: "soon" })) as never });
    registerHelpContactEndpoint(app, { session, save: async (contact) => { saved.push(contact); }, audit: async (name) => { audited.push(name); } });
  });
  for (const role of [null, "user"]) {
    assert.equal((await as(role)("POST /maintainer/users/:username/password-reset")).status, 403);
    assert.equal((await as(role)("PATCH /maintainer/help-contact", { contact: "me" })).status, 403);
  }
  assert.equal((await as("maintainer")("POST /maintainer/users/:username/password-reset")).status, 201);
  assert.deepEqual(await as("maintainer")("PATCH /maintainer/help-contact", { contact: "  มานี 081 " }), { status: 200, body: { helpContact: "มานี 081" } });
  assert.equal((await as("maintainer")("PATCH /maintainer/help-contact", { contact: "x".repeat(500) })).status, 400);
  assert.deepEqual([saved, audited], [["มานี 081"], ["me"]]);
});

test("a refused session says when the account is paused, and nothing more otherwise", async () => {
  const me = (reason: "paused" | null) => server((app) => registerSessionEndpoints(app as never, { read: (async () => null) as never, reason: async () => reason }))("GET /auth/me");
  assert.deepEqual(await me("paused"), { status: 401, body: { error: "Session expired. Please sign in again.", reason: "paused" } });
  assert.deepEqual(await me(null), { status: 401, body: { error: "Session expired. Please sign in again." } });
});

test("our own sentences pass, and texts of the database, the network and bugs do not", () => {
  assert.equal(errorMessage(new Error("Only the office owner can do this.")), "Only the office owner can do this.");
  assert.equal(errorMessage(new DeadLinkError()), new DeadLinkError().message);
  for (const error of [databaseError, new TypeError("x is not a function"), new Error("Connection terminated unexpectedly"), new Error("timeout exceeded when trying to connect"), "text", null]) {
    assert.equal(errorMessage(error), "This did not work. Try again.");
  }
});

test("people inside are named once, and only to those who run the office", async () => {
  const person = (username: string, displayName: string, presence = "online") => ({ username, displayName, presence });
  assert.deepEqual(namesInside([person("b", "มานี"), person("a", ""), person("a", ""), person("c", "Gone", "away")]), ["a", "มานี"]);
  const ask = async () => ({ names: ["มานี", 5] });
  assert.deepEqual(await readPeopleInside("me", false, "o", { role: async () => "owner", ask }), ["มานี"]);
  for (const role of ["user", null] as const) await assert.rejects(readPeopleInside("me", false, "o", { role: async () => role, ask }), /people who run this office/);
  await assert.rejects(readPeopleInside("me", false, "o", { role: async () => "owner", ask: async () => { throw databaseError; } }), /Could not see who is inside/);
});
