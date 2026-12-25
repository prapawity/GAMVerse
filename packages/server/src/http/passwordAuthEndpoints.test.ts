import assert from "node:assert/strict";
import test from "node:test";
import { createSignInGuard, REGISTRATIONS_PER_ADDRESS, SIGN_IN_WINDOW_MS, WRONG_PASSWORDS_PER_ADDRESS } from "../auth/signInGuard.js";
import type { HttpRequest, HttpResponse } from "./middleware.js";
import { registerPasswordAuthEndpoints } from "./passwordAuthEndpoints.js";

const RIGHT = "correct-horse-1";
function harness(options: { open?: () => Promise<boolean>; session?: { username: string } | null } = {}) {
  let time = 0, checks = 0, accounts = 0;
  const guard = createSignInGuard(() => time);
  const handlers = new Map<string, (request: HttpRequest, response: HttpResponse) => Promise<void>>();
  const answer = async (_username: unknown, password: unknown) => { checks += 1; await new Promise((resolve) => setImmediate(resolve)); return password === RIGHT ? { sessionToken: "token", user: { username: "u" } } : { error: "The sign-in name or the password is not right." }; };
  registerPasswordAuthEndpoints({ post: (path, handler) => { handlers.set(path, handler); } }, {
    setSessionCookie: () => {}, guard, session: (async () => options.session ?? null) as never,
    login: answer as never, changePassword: answer as never, registrationOpen: options.open ?? (async () => true),
    register: (async () => { accounts += 1; return { sessionToken: "token", user: { username: "u" } }; }) as never,
  });
  const post = async (path: string, body: Record<string, unknown>, address = "10.0.0.1") => {
    const out = { status: 200, headers: {} as Record<string, string>, body: undefined as { error?: string } | undefined };
    const response = { status(code: number) { out.status = code; return this; }, json(value: { error?: string }) { out.body = value; }, setHeader(name: string, value: string) { out.headers[name] = value; } } as unknown as HttpResponse;
    await handlers.get(path)!({ body, header: () => undefined, socket: { remoteAddress: address } } as unknown as HttpRequest, response);
    return out;
  };
  return { post, guard, wait: (ms: number) => { time += ms; }, checks: () => checks, accounts: () => accounts };
}

test("the 11th wrong password for an account is not checked any more, also when all come at once", async () => {
  const h = harness();
  const answers = await Promise.all(Array.from({ length: 40 }, () => h.post("/auth/login", { username: "alice", password: "wrong-guess" })));
  assert.deepEqual([answers.filter((a) => a.status === 401).length, answers.filter((a) => a.status === 429).length, h.checks()], [10, 30, 10]);
  const blocked = await h.post("/auth/login", { username: " Alice ", password: RIGHT });
  assert.equal(blocked.status, 429, "the right password must not show itself during the block");
  assert.equal(blocked.headers["Retry-After"], "900");
  assert.equal(blocked.body?.error, "Too many wrong passwords. Try again in 15 minutes.");
  assert.equal((await h.post("/auth/maintainer/login", { username: "alice", password: RIGHT })).status, 429, "the maintainer page has no second set of tries");
  h.wait(SIGN_IN_WINDOW_MS);
  assert.equal((await h.post("/auth/login", { username: "alice", password: RIGHT })).status, 200);
});

test("a stranger who guesses a colleague's password does not lock the colleague out", async () => {
  const h = harness();
  for (let i = 0; i < 12; i++) await h.post("/auth/login", { username: "alice", password: "wrong-guess" }, "203.0.113.9");
  assert.equal((await h.post("/auth/login", { username: "alice", password: RIGHT }, "10.0.0.1")).status, 200);
});

test("100 people behind one address sign in at the same moment, most after a typing mistake", async () => {
  const h = harness();
  const answers = await Promise.all(Array.from({ length: 100 }, async (_, i) => {
    if (i % 3) await h.post("/auth/login", { username: `person-${i}`, password: "typing-mistake" });
    return (await h.post("/auth/login", { username: `person-${i}`, password: RIGHT })).status;
  }));
  assert.equal(answers.every((status) => status === 200), true);
});

test("one address cannot try one password on every account", async () => {
  const h = harness();
  for (let i = 0; i < WRONG_PASSWORDS_PER_ADDRESS; i++) assert.equal((await h.post("/auth/login", { username: `person-${i}`, password: "Summer2026" })).status, 401);
  assert.equal((await h.post("/auth/login", { username: "person-next", password: "Summer2026" })).status, 429);
});

test("a blocked address cannot fill the memory with names, nor use up the tries of an account", async () => {
  const h = harness();
  for (let i = 0; i < 20_000; i++) await h.post("/auth/login", { username: `name-${i}`, password: "wrong-guess" }, "203.0.113.9");
  assert.deepEqual([h.checks(), h.guard.rememberedAccounts()], [WRONG_PASSWORDS_PER_ADDRESS, WRONG_PASSWORDS_PER_ADDRESS]);
  // One account without tries left does not use up those of the address: colleagues there still sign in.
  for (let i = 0; i < 1_000; i++) await h.post("/auth/login", { username: "alice", password: "wrong-guess" });
  assert.equal((await h.post("/auth/login", { username: "bob", password: RIGHT })).status, 200);
});

test("a home with an IPv6 network gets no more tries than one address, and its neighbours keep theirs", async () => {
  const h = harness();
  const guess = (address: string) => h.post("/auth/login", { username: "alice", password: "wrong-guess" }, address);
  for (let i = 0; i < 100; i++) await guess(`2001:db8:1:2::${i.toString(16)}`);
  assert.equal(h.checks(), 10);
  assert.equal((await guess("2001:db8:1:3::1")).status, 401);
});

test("the current password cannot be guessed with a stolen session, and none is accepted without a session", async () => {
  const h = harness({ session: { username: "alice" } });
  for (let i = 0; i < 10; i++) assert.equal((await h.post("/auth/password/change", { currentPassword: "wrong-guess" })).status, 400);
  assert.equal((await h.post("/auth/password/change", { currentPassword: RIGHT })).status, 429);
  assert.equal((await harness().post("/auth/password/change", { currentPassword: RIGHT })).status, 401);
});

test("registration has a limit per address and a switch, and stays closed when the switch cannot be read", async () => {
  const h = harness();
  const statuses: number[] = [];
  for (let i = 0; i <= REGISTRATIONS_PER_ADDRESS; i++) statuses.push((await h.post("/auth/register", { username: `new-${i}`, password: RIGHT })).status);
  assert.deepEqual([statuses.filter((status) => status === 201).length, statuses.at(-1), h.accounts()], [REGISTRATIONS_PER_ADDRESS, 429, REGISTRATIONS_PER_ADDRESS]);
  assert.ok(REGISTRATIONS_PER_ADDRESS >= 100, "a whole office registers from one address");
  assert.equal((await h.post("/auth/register", { username: "elsewhere", password: RIGHT }, "10.0.0.2")).status, 201);
  const closed = harness({ open: async () => false });
  assert.deepEqual([(await closed.post("/auth/register", { username: "stranger", password: RIGHT })).status, closed.accounts()], [423, 0]);
  const unknown = harness({ open: async () => { throw new Error("offline"); } });
  assert.deepEqual([(await unknown.post("/auth/register", { username: "stranger", password: RIGHT })).status, unknown.accounts()], [503, 0]);
});
