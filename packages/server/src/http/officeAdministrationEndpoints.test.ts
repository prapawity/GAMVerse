import { OfficeLayoutChanged } from "../offices/village/editorLayout.js";
import assert from "node:assert/strict";
import test from "node:test";
import { OfficeActionError } from "../offices/officeActionError.js";
import type { HttpRequest, HttpResponse } from "./middleware.js";
import { INVITES_PER_PERSON, registerOfficeAdministrationEndpoints } from "./officeAdministrationEndpoints.js";

const OFFICE = "00000000-0000-4000-8000-000000000001";
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
function harness(options: { session?: { username: string; role: string } | null; fail?: Error; notifyFails?: (action: string, username: unknown) => boolean } = {}) {
  const handlers = new Map<string, Handler>(), calls: unknown[][] = [], notified: unknown[][] = [];
  const register = (method: string) => (path: string, handler: Handler) => { handlers.set(`${method} ${path}`, handler); };
  const answers: Record<string, unknown> = { removeOfficeMember: { revokedLinks: 2 }, handOverOffice: { formerOwner: "alice", owner: "bob" }, listDeletedOffices: [], listOfficeRevisions: [], restoreOfficeRevision: { kind: "props" }, createOfficeInvite: { id: "1" }, restoreDeletedOffice: "Office" };
  const actions = new Proxy({}, { get: (_target, name: string) => async (...args: unknown[]) => { calls.push([name, ...args]); if (options.fail) throw options.fail; return answers[name]; } });
  registerOfficeAdministrationEndpoints({ get: register("GET"), post: register("POST"), patch: register("PATCH"), delete: register("DELETE") }, {
    session: async () => (options.session === undefined ? { username: "alice", role: "user" } : options.session), actions: actions as never,
    notify: async (action, body) => { notified.push([action, body.username]); return !options.notifyFails?.(action, body.username); },
  });
  const call = async (key: string, params: Record<string, string> = {}, body: Record<string, unknown> = {}) => {
    let status = 200, answer: { error?: string; warning?: string } | undefined;
    const response = { setHeader() {}, status(code: number) { status = code; return this; }, json(value: { error?: string }) { answer = value; }, sendStatus(code: number) { status = code; } } as unknown as HttpResponse;
    await handlers.get(key)!({ params: key.includes(":officeId") ? { officeId: OFFICE, ...params } : params, body } as unknown as HttpRequest, response);
    return { status, answer };
  };
  return { call, calls, notified, keys: [...handlers.keys()] };
}

test("no administration route does anything without a session, and the person is never taken from the request", async () => {
  const stranger = harness({ session: null });
  assert.equal(stranger.keys.length, 11);
  for (const key of stranger.keys) assert.equal((await stranger.call(key, {}, { username: "root" })).status, 401, key);
  assert.deepEqual([stranger.calls, stranger.notified], [[], []]);
  const h = harness();
  for (const key of h.keys) await h.call(key, { username: "bob", versionId: "5" }, { username: "bob", actor: "root", isMaintainer: true });
  assert.equal(h.calls.length, 11);
  for (const [name, actor, isMaintainer] of h.calls) assert.deepEqual([actor, isMaintainer], ["alice", false], String(name));
  const maintainer = harness({ session: { username: "boss", role: "maintainer" } });
  await maintainer.call("POST /offices/:officeId/owner", {}, { username: "bob" });
  assert.deepEqual(maintainer.calls[0], ["handOverOffice", "boss", true, OFFICE, "bob"]);
});

test("removing a member tells how many links ended; a hand-over gives both people their new rights", async () => {
  const h = harness();
  assert.deepEqual(await h.call("DELETE /offices/:officeId/members/:username", { username: "bob" }), { status: 200, answer: { revokedLinks: 2 } });
  assert.deepEqual(h.notified.splice(0), [["members/recheck", "bob"], ["offices/map", undefined]]);
  assert.deepEqual(await h.call("POST /offices/:officeId/owner", {}, { username: "bob" }), { status: 200, answer: { ownerUsername: "bob" } });
  assert.deepEqual(h.notified, [["members/recheck", "bob"], ["members/recheck", "alice"]]);
});

test("one person can invite a whole office in an hour, and not more", async () => {
  const h = harness();
  const invite = () => h.call("POST /offices/:officeId/invites", {}, { role: "user" });
  for (let i = 0; i < INVITES_PER_PERSON; i++) assert.equal((await invite()).status, 201);
  assert.ok(INVITES_PER_PERSON >= 100);
  const refused = await invite();
  assert.deepEqual([refused.status, h.calls.length], [429, INVITES_PER_PERSON]);
  assert.match(refused.answer!.error!, /Try again in \d+ minutes\./);
});

test("refusals keep their status and text, and database errors do not show", async () => {
  const restore = "POST /offices/:officeId/versions/:versionId/restore";
  assert.deepEqual(await harness({ fail: new OfficeActionError(404, "This version is no longer available.") }).call(restore), { status: 404, answer: { error: "This version is no longer available." } });
  assert.equal((await harness({ fail: new Error("You cannot manage office roles.") }).call("PATCH /offices/:officeId/members/:username")).status, 403);
  const broken = await harness({ fail: Object.assign(new Error("relation app_offices does not exist"), { code: "42P01" }) }).call("DELETE /offices/:officeId");
  assert.deepEqual(broken, { status: 503, answer: { error: "This did not work. Try again." } });
  const h = harness();
  assert.equal((await h.call("DELETE /offices/:officeId", { officeId: "deleted" })).status, 404);
  assert.equal(h.calls.length, 0);
});

test("a stored change is a success with a warning when the open office does not hear about it, and both people are still told", async () => {
  const changes = ["PATCH /offices/:officeId/members/:username", "DELETE /offices/:officeId/members/:username", "POST /offices/:officeId/owner", "DELETE /offices/:officeId", "POST /offices/:officeId/versions/:versionId/restore"];
  for (const change of changes) {
    const silent = await harness({ notifyFails: () => true }).call(change, { username: "bob", versionId: "5" }, { username: "bob" });
    assert.deepEqual([silent.status, silent.answer!.error], [200, undefined], change);
    assert.match(silent.answer!.warning!, /^Saved\. The open office has not answered yet/, change);
    assert.equal((await harness().call(change, { username: "bob", versionId: "5" }, { username: "bob" })).answer!.warning, undefined, change);
  }
  const half = harness({ notifyFails: (_action, username) => username === "bob" });
  assert.match((await half.call("POST /offices/:officeId/owner", {}, { username: "bob" })).answer!.warning!, /^Saved\. The open office/);
  assert.deepEqual(half.notified, [["members/recheck", "bob"], ["members/recheck", "alice"]], "the former owner has new rights too");
});

test("a history restore that loses a race with a layout switch reports a conflict without notifying the office", async () => {
  const h = harness({ fail: new OfficeLayoutChanged() });
  const result = await h.call("POST /offices/:officeId/versions/:versionId/restore", { versionId: "3" });
  assert.deepEqual(result, { status: 409, answer: { code: "layout-changed", error: "This work belongs to the other office layout." } });
  assert.deepEqual(h.notified, []);
});
