import assert from "node:assert/strict";
import test from "node:test";
import { loadArrival, signedInRoute, wayBack } from "./arrival";
import { entryLinkOf } from "../workspace/officeEntryLink";
import { noticeForAddress } from "./entryNotice";
import { PLAIN_WORDS } from "./plainRequest";

const TOKEN = "a".repeat(43), HOME = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222";
type Office = { id: string }; type Invite = { id: string; officeId: string };
function arrive(path: string, more: { accept?: Response; invites?: Invite[]; offices?: string[]; joined?: string; saved?: string; list?: Response } = {}) {
  const calls: string[] = [];
  let offices = more.offices ?? [HOME];
  const fetcher = (async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url === "/offices") return more.list ?? Response.json({ offices: offices.map((id) => ({ id })), invites: more.invites ?? [] });
    if (more.joined) offices = [...offices, more.joined];
    return more.accept ?? Response.json({ officeId: more.joined });
  }) as typeof fetch;
  return { calls, arrival: loadArrival<Office, Invite>({ endpoint: "", path, origin: "https://office.test", username: "somsri", savedOfficeId: more.saved ?? null, fetcher }) };
}

test("a dead invitation leads to the start page with the reason, and the list of offices is there", async () => {
  const { arrival } = arrive(`/share/${TOKEN}`, { accept: Response.json({ error: "x", reason: "dead-link" }, { status: 410 }) });
  assert.deepEqual(await arrival, { offices: [{ id: HOME }], invites: [], destination: null, addressed: false, leaveAddress: true, notice: { kind: "deadLink" } });
});

test("a good invitation leads into its office", async () => {
  const result = await arrive(`/join/${TOKEN}`, { joined: OTHER }).arrival;
  assert.deepEqual([result.destination, result.leaveAddress, result.notice], [{ id: OTHER }, true, null]);
});

test("a server that is away is not a dead invitation and not an empty list", async () => {
  await assert.rejects(arrive(`/join/${TOKEN}`, { accept: new Response("<html>", { status: 502 }) }).arrival, { message: PLAIN_WORDS.away });
  await assert.rejects(arrive("/", { list: new Response("<html>", { status: 502 }) }).arrival, { message: PLAIN_WORDS.away });
});

test("an office that is not open to this person gives a request to send, which names the person and not the office", async () => {
  const { notice, leaveAddress, destination } = await arrive(`/office/${OTHER}`).arrival;
  assert.deepEqual([notice?.kind, leaveAddress, destination], ["notInvited", true, null]);
  assert.match(notice!.copy!, /Please invite username somsri to the GAMVerse office at .*\/office\/22222222-/);
});

test("the address of an office opens it, also with a waiting invitation, and the last office opens from the start page", async () => {
  assert.deepEqual((await arrive(`/office/${HOME}`).arrival).addressed, true);
  const waiting = arrive(`/meeting/${OTHER}`, { invites: [{ id: "i", officeId: OTHER }], joined: OTHER });
  assert.deepEqual((await waiting.arrival).destination, { id: OTHER });
  assert.deepEqual(waiting.calls, ["GET /offices", "POST /office-invites/accept", "GET /offices"]);
  assert.deepEqual((await arrive("/", { saved: HOME }).arrival).destination, { id: HOME });
  assert.equal((await arrive("/maintainer/offices", { saved: HOME }).arrival).destination, null, "the maintainer page stays open");
});

test("an address that leads nowhere says what is wrong with it", () => {
  for (const [path, kind] of [["/helo", "unknownAddress"], ["/office/123", "incompleteOffice"], ["/meeting/x", "incompleteOffice"], ["/join/short", "incompleteLink"], ["/share/", "incompleteLink"], ["/reset/abc", "incompleteLink"]]) {
    assert.equal(noticeForAddress(path!)?.kind, kind, path);
  }
  for (const path of ["/", "/forgot", "/maintainer", `/office/${HOME}`, `/join/${TOKEN}`, `/share/${TOKEN}`]) assert.equal(noticeForAddress(path), null, path);
  assert.deepEqual([entryLinkOf(`/join/${TOKEN}`), entryLinkOf(`/share/${TOKEN}`), entryLinkOf("/")], [{ kind: "join", token: TOKEN }, { kind: "share", token: TOKEN }, null]);
});

test("somebody who may not look after GAMVerse stays signed in and reads why the page did not open", () => {
  for (const path of ["/maintainer", "/maintainer/platform"]) assert.deepEqual(wayBack(path, "user"), { notice: { kind: "maintainersOnly" } }, path);
  assert.equal(wayBack("/maintainer", "maintainer"), null);
  for (const role of ["user", "maintainer"]) assert.deepEqual(wayBack("/forgot", role), { notice: null });
  assert.equal(wayBack("/", "user"), null);
});

test("signed-in home routes respect the account role and preserve deep links", async () => {
  for (const path of ["/", "/lobby"]) {
    assert.equal(signedInRoute(path, "maintainer", false).path, "/maintainer");
    assert.equal(signedInRoute(path, "maintainer", true).path, "/maintainer");
    assert.equal(signedInRoute(path, "user", true).path, "/lobby");
    assert.equal(signedInRoute(path, "user", false).path, "/character");
  }
  assert.deepEqual(signedInRoute("/maintainer/platform", "user", true), {path: "/lobby", notice: {kind: "maintainersOnly"}});
  for (const path of ["/maintainer/offices", "/character", "/office/" + HOME, "/meeting/" + HOME, "/join/" + TOKEN, "/share/" + TOKEN])
    assert.equal(signedInRoute(path, "maintainer", true).path, path);
  for (const path of ["/lobby", "/lobby/"]) {
    assert.equal(noticeForAddress(path), null);
    assert.equal((await arrive(path, { saved: HOME }).arrival).destination, null);
  }
});
