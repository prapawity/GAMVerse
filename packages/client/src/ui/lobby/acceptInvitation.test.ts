import assert from "node:assert/strict";
import test from "node:test";
import { ENTRY_REFUSAL } from "@gammyverse/shared";
import { acceptInvitation } from "./acceptInvitation";

const invite = { id: "71", officeId: "garden" };
const office = { id: "garden", name: "New Garden", ownerUsername: "mia", role: "admin" };
const list = { offices: [{ ...office, id: "other" }, office], invites: [] };
function accept(answer: Response, offices = Response.json(list)) {
  const calls: unknown[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    calls.push([init.method, url, init.body, init.credentials]);
    return url === "/api/offices" ? offices : answer;
  }) as typeof fetch;
  return { result: acceptInvitation("/api", invite, { fetcher }), calls };
}

test("entry uses the matching office and its actual role from the list read after acceptance", async () => {
  const { result, calls } = accept(Response.json({ officeId: invite.officeId }));
  assert.deepEqual(await result, { accepted: true, office, list });
  assert.deepEqual(calls, [
    ["POST", "/api/office-invites/accept", '{"inviteId":"71"}', "include"],
    ["GET", "/api/offices", undefined, "include"],
  ]);
});

test("a refused invitation stays in the lobby with the server's reason and never looks for an office", async () => {
  const { result, calls } = accept(Response.json({ error: "This office is full." }, { status: 403 }));
  assert.deepEqual(await result, { accepted: false, problem: "This office is full." });
  assert.equal(calls.length, 1);
  const expired = accept(Response.json({ reason: ENTRY_REFUSAL.deadLink }, { status: 410 }));
  assert.deepEqual(await expired.result, { accepted: false, problem: "This invitation is no longer valid. Ask the person who invited you for a new one." });
  assert.equal(expired.calls.length, 1);
});

test("an empty or mismatched success response never opens an office", async () => {
  for (const answer of [{}, { officeId: "" }, { officeId: "other" }]) {
    const { result, calls } = accept(Response.json(answer));
    assert.deepEqual(await result, { accepted: false, problem: "Could not accept this invitation. Try again." });
    assert.equal(calls.length, 1);
  }
});

test("after acceptance, a failed read or missing membership never offers another office or asks to accept twice", async () => {
  for (const offices of [new Response("", { status: 502 }), Response.json({ offices: [{ id: "other" }] })]) {
    const result = await accept(Response.json({ officeId: invite.officeId }), offices).result;
    assert.ok(result.accepted && "problem" in result);
    assert.match(result.problem, /Invitation accepted.*My offices/);
  }
});
