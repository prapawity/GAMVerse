import assert from "node:assert/strict";
import test from "node:test";
import { DAILY_REVISION_DAYS, DELETED_OFFICE_UNDO_DAYS } from "@gammyverse/shared";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { confirmsName, deleteOfficeText, insideText, memberActions, memberIdentity, officeRequest, removalNotice, versionsKeptText, versionOrigin, versionQuestion, versionTitle, type ManagedMember } from "./officeManagement";

const member = (role: ManagedMember["role"]): ManagedMember => ({ username: "bob", role, joinedAt: null });

test("a member's display name comes before the sign-in name and role, with both names in confirmations", async () => {
  Object.assign(globalThis, { React });
  const { MemberName } = await import("./ManageOfficeDialog");
  const render = (person: ManagedMember) => renderToStaticMarkup(React.createElement(MemberName, { member: person }));
  const named = { ...member("admin"), displayName: "มานี" };
  assert.match(render(named), /<strong>มานี<\/strong><small>Sign-in name: bob<\/small><small>Admin<\/small>/);
  assert.equal(memberIdentity(named).label, "มานี (bob)");
  assert.equal(memberIdentity({ ...named, username: "alice" }).label, "มานี (alice)");
  for (const displayName of [undefined, "  ", "bob"]) {
    const fallback = render({ ...member("owner"), displayName });
    assert.match(fallback, /<strong>bob<\/strong><small>Owner<\/small>/);
    assert.equal(fallback.match(/bob/g)?.length, 1);
  }
});

test("only the owner and maintainers can hand an office over; admins remove members but not admins", () => {
  for (const role of ["owner", "maintainer"] as const) {
    assert.deepEqual(memberActions(role, member("user")), { handOver: true, changeRole: true, remove: true });
    assert.deepEqual(memberActions(role, member("owner")), { handOver: false, changeRole: false, remove: false });
  }
  assert.deepEqual(memberActions("admin", member("user")), { handOver: false, changeRole: false, remove: true });
  assert.deepEqual(memberActions("admin", member("admin")), { handOver: false, changeRole: false, remove: false });
  assert.deepEqual(memberActions("user", member("user")), { handOver: false, changeRole: false, remove: false });
});

test("removing somebody says that open links have to be sent again", () => {
  assert.equal(removalNotice("bob", 0), "bob was removed.");
  assert.equal(removalNotice("bob", 1), "bob was removed. 1 open link or invitation to this office no longer works, so that bob cannot come back with it. Send a new one to people who have not joined yet.");
  assert.equal(removalNotice("bob", 3), "bob was removed. 3 open links and invitations to this office no longer work, so that bob cannot come back with one. Send new ones to people who have not joined yet.");
});

test("people are told the periods the server uses", () => {
  assert.match(deleteOfficeText(), new RegExp(`bring it back with everything in it for ${DELETED_OFFICE_UNDO_DAYS} days;`));
  assert.match(versionsKeptText(), new RegExp(`the last ${DAILY_REVISION_DAYS} days\\.$`));
});

test("a version says what it holds", () => {
  const version = { id: "1", kind: "props", itemCount: 2588, replacedBy: "bob", replacedAt: "" } as const;
  assert.equal(versionTitle(version), "Furniture, 2,588 items");
  assert.equal(versionTitle({ ...version, kind: "map", itemCount: 1 }), "Map, 1 room");
  assert.match(versionQuestion(version), /^Put it back/);
  assert.equal(versionOrigin(version, "Dec 25"), "Dec 25, before a change by bob");
  const kept = { ...version, kind: "map", setAside: true } as const;
  assert.equal(versionOrigin(kept, "Dec 25"), "Kept by bob, Dec 25. Not used yet.");
  assert.match(versionQuestion(kept), /^Use this version/, "it was never there, so nothing is put back");
});

test("requests send JSON, accept an empty answer and show the server's reason", async () => {
  const calls: RequestInit[] = [];
  const fetcher = (answer: Response) => (async (_url: string, init: RequestInit) => { calls.push(init); return answer; }) as unknown as typeof fetch;
  assert.deepEqual(await officeRequest("/x", { method: "DELETE", failure: "No.", fetcher: fetcher(new Response(null, { status: 204 })) }), {});
  await officeRequest("/x", { method: "POST", body: { username: "bob" }, failure: "No.", fetcher: fetcher(Response.json({})) });
  assert.deepEqual([calls[0]!.body, calls[1]!.body, calls[1]!.credentials], [undefined, '{"username":"bob"}', "include"]);
  await assert.rejects(officeRequest("/x", { failure: "No.", fetcher: fetcher(Response.json({ error: "Only the owner can do this." }, { status: 403 })) }), /Only the owner can do this/);
  await assert.rejects(officeRequest("/x", { failure: "No.", fetcher: fetcher(new Response("<html>", { status: 500 })) }), { message: "No." });
});

test("the question before deleting names who is inside, and an unknown answer is not nobody", () => {
  assert.equal(insideText([]), "Nobody is inside right now.");
  assert.equal(insideText(["มานี"]), "มานี is inside now and has to leave.");
  assert.equal(insideText(["A", "B"]), "A and B are inside now and have to leave.");
  assert.equal(insideText(["A", "B", "C", "D", "E", "F"]), "A, B, C, D, E and F are inside now and have to leave.");
  assert.equal(insideText(["A", "B", "C", "D", "E", "F", "G"]), "A, B, C, D, E and 2 others are inside now and have to leave.");
  assert.match(insideText(null), /not known who is inside/);
});

test("the typed name counts with other capitals and spaces, but not another name", () => {
  for (const typed of ["Garden House", " garden  house ", "GARDEN HOUSE"]) assert.equal(confirmsName(typed, "Garden House"), true, typed);
  for (const typed of ["", "Garden", "Garden Houses"]) assert.equal(confirmsName(typed, "Garden House"), false, typed);
});
