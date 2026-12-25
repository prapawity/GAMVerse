import assert from "node:assert/strict";
import test from "node:test";
import { readAccount, submissionProblem, submitAccount, type AuthSubmission } from "./account";
import { PLAIN_WORDS } from "./plainRequest";

const fetcher = (answer: Response | Error, seen: { url: string; body: unknown }[] = []) => (async (url: string, init?: RequestInit) => { seen.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined }); if (answer instanceof Error) throw answer; return answer; }) as typeof fetch;

test("only a clear no of the server means signed out; a server that restarts never does", async () => {
  assert.deepEqual(await readAccount("", { fetcher: fetcher(Response.json({ user: { username: "mia" } })) }), { user: { username: "mia" } });
  assert.deepEqual(await readAccount("", { fetcher: fetcher(Response.json({ error: "x" }, { status: 401 })) }), { user: null, paused: false });
  assert.deepEqual(await readAccount("", { fetcher: fetcher(Response.json({ error: "x", reason: "paused" }, { status: 401 })) }), { user: null, paused: true });
  for (const away of [new Response("<html>", { status: 502 }), Response.json({}, { status: 500 }), new TypeError("Failed to fetch"), new Response("<html>", { status: 200 }), Response.json({})]) {
    await assert.rejects(readAccount("", { fetcher: fetcher(away) }));
  }
});

const person: AuthSubmission = { mode: "register", username: "somsri", password: "long-enough", displayName: "สมศรี ใจดี" };
test("a Thai name is fine as the name others see, and each rule is said in our own words", () => {
  assert.equal(submissionProblem(person), null);
  assert.equal(submissionProblem({ ...person, displayName: "  " })?.field, "displayName");
  assert.equal(submissionProblem({ ...person, username: "สมศรี" })?.field, "username");
  assert.equal(submissionProblem({ ...person, password: "short" })?.field, "password");
  assert.equal(submissionProblem({ ...person, mode: "login", displayName: "", password: "short" }), null, "old passwords are not judged");
  assert.equal(submissionProblem({ ...person, mode: "login", username: " " })?.field, "username");
});

test("everybody uses one door, registering sends the name others see, and a taken name comes with a free one", async () => {
  const seen: { url: string; body: unknown }[] = [];
  assert.deepEqual(await submitAccount("", { ...person, mode: "login" }, { fetcher: fetcher(Response.json({ user: { role: "maintainer" } }), seen) }), { user: { role: "maintainer" } });
  assert.deepEqual(await submitAccount("", person, { fetcher: fetcher(Response.json({ error: "This sign-in name is not free. Try somsri2.", suggestion: "somsri2" }, { status: 409 }), seen) }), { problem: "This sign-in name is not free. Try somsri2.", suggestion: "somsri2" });
  assert.deepEqual(seen, [
    { url: "/auth/login", body: { username: "somsri", password: "long-enough" } },
    { url: "/auth/register", body: { username: "somsri", password: "long-enough", displayName: "สมศรี ใจดี" } },
  ]);
  assert.deepEqual(await submitAccount("", person, { fetcher: fetcher(Response.json({ error: "The sign-in name or the password is not right." }, { status: 401 })) }), { problem: "The sign-in name or the password is not right." });
  assert.deepEqual(await submitAccount("", person, { fetcher: fetcher(new Response("<html>", { status: 502 })) }), { problem: PLAIN_WORDS.away });
});
