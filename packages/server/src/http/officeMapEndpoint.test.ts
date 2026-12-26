import assert from "node:assert/strict";
import test from "node:test";
import { keepStoredGround } from "@gammyverse/shared";
import { OfficeLayoutChanged } from "../offices/village/editorLayout.js";
import { OfficeMapVersionConflict } from "../offices/repository.js";
import type { HttpRequest, HttpResponse, requestSession } from "./middleware.js";
import { registerOfficeMapEndpoint } from "./officeMapEndpoint.js";

const OFFICE_ID = "office-1";
type Options = { username?: string | null; mapEditing?: boolean; initialized?: boolean; save?: () => Promise<{ config: unknown; configVersion: number; desksVersion: number }> };

function endpoint(options: Options = {}) {
  const saved: unknown[][] = [], told: string[] = [];
  let handler: (request: HttpRequest, response: HttpResponse) => Promise<void> = async () => {};
  registerOfficeMapEndpoint({ put: (_path, added) => { handler = added; } }, async (officeId) => { told.push(officeId); }, {
    session: async () => (options.username === null ? null : { username: options.username ?? "alice", role: "user" } as NonNullable<Awaited<ReturnType<typeof requestSession>>>),
    readFeatures: async () => ({ mapEditing: options.mapEditing ?? true }), isInitialized: async () => options.initialized ?? true,
    save: async (...args) => { saved.push(args); return options.save ? options.save() : { config: {}, configVersion: 3, desksVersion: 5 }; },
  });
  const send = async (body: Record<string, unknown> = { configVersion: 2, layout: {}, username: "victim" }) => {
    const answer = { status: 200, body: undefined as unknown, headers: {} as Record<string, string> };
    const response = { status: (code: number) => { answer.status = code; return response; }, json: (value: unknown) => { answer.body = value; }, setHeader: (name: string, value: string) => { answer.headers[name] = value; } } as unknown as HttpResponse;
    await handler({ params: { officeId: OFFICE_ID }, body } as unknown as HttpRequest, response);
    return answer;
  };
  return { send, saved, told, options };
}

test("a map is saved under the name of the session, and the office hears of it", async () => {
  const { send, saved, told } = endpoint();
  assert.deepEqual((await send()).body, { config: {}, configVersion: 3, desksVersion: 5 });
  assert.deepEqual([saved[0]!.slice(0, 3), told], [["alice", false, OFFICE_ID], [OFFICE_ID]]);
  assert.equal(saved[0]![5], keepStoredGround, "a page from before the painted ground deletes nothing");
});

test("nobody saves maps in quick succession, and other people are not held up by it", async () => {
  const { send, saved, options } = endpoint();
  for (let i = 0; i < 10; i += 1) assert.equal((await send()).status, 200);
  const refused = await send();
  assert.equal(refused.status, 429);
  assert.ok(Number(refused.headers["Retry-After"]) >= 1);
  assert.equal(saved.length, 10);
  options.username = "bob";
  assert.equal((await send()).status, 200);
});

test("a save without a session, without the right to edit or while editing is off changes nothing", async () => {
  const anonymous = endpoint({ username: null });
  assert.equal((await anonymous.send()).status, 401);
  assert.deepEqual(anonymous.saved, []);
  const off = endpoint({ mapEditing: false });
  assert.equal((await off.send()).status, 423);
  assert.deepEqual(off.saved, []);
  assert.equal((await endpoint({ mapEditing: false, initialized: false }).send({ configVersion: 1 })).status, 200, "the first map of a new office");
  for (const [message, status] of [["Only office owners, admins, and maintainers can edit the map.", 403], ["Office not found or access denied.", 403], ["Office maps require PostgreSQL.", 503], ["Map layout is invalid.", 400]] as const) {
    const { send, told } = endpoint({ save: async () => { throw new Error(message); } });
    assert.deepEqual([(await send()).status, told], [status, []], message);
  }
  const conflict = await endpoint({ save: async () => { throw new OfficeMapVersionConflict({ config: { version: 1 }, configVersion: 7, changedBy: "Bob" }); } }).send();
  const { configVersion, changedBy } = conflict.body as { configVersion: number; changedBy: string };
  assert.deepEqual([conflict.status, configVersion, changedBy], [409, 7, "Bob"]);
});

test("a draft from the other layout is a distinct conflict with no join candidate", async () => {
  const { send, told } = endpoint({ save: async () => { throw new OfficeLayoutChanged(); } });
  const answer = await send();
  assert.equal(answer.status, 409);
  assert.deepEqual(answer.body, { code: "layout-changed", error: "This work belongs to the other office layout." });
  assert.deepEqual(told, []);
});
