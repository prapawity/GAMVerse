import assert from "node:assert/strict";
import test from "node:test";
import { memberActions, officeRequest, removalNotice, versionQuestion, versionTitle, type ManagedMember } from "./officeManagement";

const member = (role: ManagedMember["role"]): ManagedMember => ({ username: "bob", role, joinedAt: null });

test("only the owner and maintainers can hand an office over; admins remove members but not admins", () => {
  for (const role of ["owner", "maintainer"] as const) {
    assert.deepEqual(memberActions(role, member("user")), { handOver: true, changeRole: true, remove: true });
    assert.deepEqual(memberActions(role, member("owner")), { handOver: false, changeRole: false, remove: false });
  }
  assert.deepEqual(memberActions("admin", member("user")), { handOver: false, changeRole: false, remove: true });
  assert.deepEqual(memberActions("admin", member("admin")), { handOver: false, changeRole: false, remove: false });
  assert.deepEqual(memberActions("user", member("user")), { handOver: false, changeRole: false, remove: false });
});

test("removing somebody says that the share link has to be made again", () => {
  assert.equal(removalNotice("bob", 0), "bob was removed.");
  assert.match(removalNotice("bob", 1), /share link of this office no longer works.*get a new link/);
  assert.match(removalNotice("bob", 2), /share links of this office no longer work,/);
});

test("a version says what it holds", () => {
  const version = { id: "1", kind: "props", itemCount: 2588, replacedBy: "bob", replacedAt: "" } as const;
  assert.equal(versionTitle(version), "Furniture, 2,588 items");
  assert.equal(versionTitle({ ...version, kind: "map", itemCount: 1 }), "Map, 1 room");
  assert.match(versionQuestion(version), /^Put the furniture back/);
});

test("requests send JSON, accept an empty answer and show the server's reason", async () => {
  const calls: RequestInit[] = [];
  const fetcher = (answer: Response) => (async (_url: string, init: RequestInit) => { calls.push(init); return answer; }) as unknown as typeof fetch;
  assert.deepEqual(await officeRequest("/x", { method: "DELETE", failure: "No.", fetcher: fetcher(new Response(null, { status: 204 })) }), {});
  await officeRequest("/x", { method: "POST", body: { username: "bob" }, failure: "No.", fetcher: fetcher(Response.json({})) });
  assert.deepEqual([calls[0]!.body, calls[1]!.body, calls[1]!.credentials], [undefined, '{"username":"bob"}', "include"]);
  await assert.rejects(officeRequest("/x", { failure: "No.", fetcher: fetcher(Response.json({ error: "Only the owner can do this." }, { status: 403 })) }), /Only the owner can do this/);
  await assert.rejects(officeRequest("/x", { failure: "No.", fetcher: fetcher(new Response("<html>", { status: 502 })) }), /^Error: No\.$/);
});
