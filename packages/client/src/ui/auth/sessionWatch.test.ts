import assert from "node:assert/strict";
import test from "node:test";
import { createSessionWatch, SESSION_CHECK_LIMIT_MS, SESSION_CHECK_RETRY_DELAYS_MS } from "./sessionWatch";

const flush = () => new Promise((resolve) => setImmediate(resolve));
function fixture(endpoint = "https://office.test") {
  const changes: boolean[] = [], paused: boolean[] = [], asked: string[] = [];
  let me: Response | Error = Response.json({ user: { username: "mia" } });
  let status = 200;
  const watch = createSessionWatch({ endpoint, username: "mia", onChange: (ended, isPaused) => { changes.push(ended); paused.push(isPaused); }, fetcher: (async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    asked.push(url);
    if (!url.endsWith("/auth/me")) return new Response("{}", { status });
    if (me instanceof Error) throw me;
    return me.clone();
  }) as typeof fetch });
  return { watch, changes, paused, asked, setMe: (value: Response | Error) => { me = value; }, setStatus: (value: number) => { status = value; } };
}
const refused = () => new Response("{}", { status: 401 });

test("a refused voice, chat or save request tells once that the sign-in ended, and the caller still gets its answer", async () => {
  for (const path of ["/media/private-token", "/offices/1/chat", "/auth/models", "/api/maintainer/overview"]) {
    const f = fixture();
    f.setMe(refused()); f.setStatus(401);
    const answers = await Promise.all([f.watch.fetch(`https://office.test${path}`), f.watch.fetch(new URL(`https://office.test${path}`))]);
    await flush();
    assert.deepEqual([answers[0]!.status, f.changes], [401, [true]], path);
    await f.watch.fetch(`https://office.test${path}`);
    await flush();
    assert.equal(f.asked.filter((url) => url.endsWith("/auth/me")).length, 1, "not asked again while it is known");
  }
});

test("a wrong password, a file, another server and a lost connection are no ended sign-in", async () => {
  const f = fixture();
  f.setStatus(401);
  await f.watch.fetch("https://office.test/auth/password/change");
  await flush();
  assert.deepEqual([f.changes, f.asked.length], [[], 2], "checked, and still signed in");
  f.setMe(refused());
  await f.watch.fetch("https://office.test/assets/a.glb");
  await f.watch.fetch("https://voice.test/rtc/validate");
  f.setStatus(403);
  await f.watch.fetch("https://office.test/offices/1/chat");
  await flush();
  assert.equal(f.asked.length, 5);
  f.setStatus(401); f.setMe(new Error("offline"));
  await f.watch.fetch("https://office.test/offices");
  await flush();
  f.setMe(new Response("{}", { status: 503 }));
  await f.watch.fetch("https://office.test/offices");
  await flush();
  assert.deepEqual(f.changes, []);
  f.watch.stop();
});

test("signing in again elsewhere ends the prompt, but not when it is somebody else", async () => {
  const f = fixture("");
  f.setMe(refused()); f.setStatus(401);
  await f.watch.fetch("/offices");
  await flush();
  f.setMe(Response.json({ user: { username: "tom" } }));
  await f.watch.check();
  assert.deepEqual(f.changes, [true]);
  f.setMe(Response.json({ user: { username: "mia" } }));
  await f.watch.check();
  assert.deepEqual(f.changes, [true, false]);
  f.watch.stop(); f.setMe(refused());
  await f.watch.check();
  assert.deepEqual(f.changes, [true, false]);
});

test("a paused account is told apart from a sign-in that simply ended", async () => {
  for (const [body, paused] of [[{ reason: "paused" }, true], [{}, false], [{ reason: "other" }, false]] as const) {
    const f = fixture("");
    f.setMe(Response.json(body, { status: 401 }));
    await f.watch.check();
    assert.deepEqual([f.changes, f.paused], [[true], [paused]]);
  }
});

test("a logout hint during an older account check verifies again once without polling", async () => {
  let answer!: (response: Response) => void;
  let count = 0;
  const changes: boolean[] = [];
  const first = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  const watch = createSessionWatch({
    endpoint: "",
    username: "mia",
    onChange: (ended) => changes.push(ended),
    fetcher: (async () => {
      count++;
      return count === 1 ? first : Response.json({}, { status: 401 });
    }) as typeof fetch,
  });
  const old = watch.check();
  const hints = [watch.changed(), watch.changed()];
  answer(Response.json({ user: { username: "mia" } }));
  await old;
  await Promise.all(hints);
  assert.equal(count, 2);
  assert.deepEqual(changes, [true]);
  watch.stop();
});
test("media access held from a previous ended session is restored only by the current account response", async () => {
  const changes: boolean[] = [];
  const watch = createSessionWatch({
    endpoint: "",
    username: "mia",
    initialEnded: true,
    onChange: (ended) => changes.push(ended),
    fetcher: (async () =>
      Response.json({ user: { username: "mia" } })) as typeof fetch,
  });
  assert.deepEqual(changes, []);
  await watch.check();
  assert.deepEqual(changes, [false]);
  watch.stop();
});


function timedWatch(initialEnded = true) {
  const timers = new Set<{ run(): void; delayMs: number }>(), changes: boolean[] = [];
  let calls = 0, fetcher: typeof fetch = (async () => Response.json({}, { status: 503 })) as typeof fetch;
  const watch = createSessionWatch({ endpoint: "", username: "mia", initialEnded, onChange: ended => changes.push(ended),
    fetcher: ((...args) => { calls++; return fetcher(...args); }) as typeof fetch,
    schedule: (run, delayMs) => { const timer = { run, delayMs }; timers.add(timer); return () => { timers.delete(timer); }; },
  });
  const run = (delayMs: number) => { const timer = [...timers].find(item => item.delayMs === delayMs); assert.ok(timer, `missing timer ${delayMs}`); timers.delete(timer); timer.run(); };
  return { watch, changes, timers, run, calls: () => calls, answer: (next: typeof fetch) => { fetcher = next; } };
}
test("a transient failed validation retries and restores an ended gate without visibility changes", async () => {
  const f = timedWatch(); await f.watch.check();
  f.answer((async () => Response.json({ user: { username: "mia" } })) as typeof fetch);
  f.run(SESSION_CHECK_RETRY_DELAYS_MS[0]); await flush();
  assert.deepEqual(f.changes, [false]); assert.equal(f.calls(), 2); assert.equal(f.timers.size, 0); f.watch.stop();
});
test("inconclusive validation has a fixed retry budget and no idle polling", async () => {
  const f = timedWatch(); await f.watch.check();
  for (const delay of SESSION_CHECK_RETRY_DELAYS_MS) { f.run(delay); await flush(); }
  assert.equal(f.calls(), 1 + SESSION_CHECK_RETRY_DELAYS_MS.length); assert.equal(f.timers.size, 0); assert.deepEqual(f.changes, []); f.watch.stop();
});
test("a stalled transport cannot hold a later logout hint indefinitely", async () => {
  const f = timedWatch(false); f.answer((() => new Promise<Response>(() => {})) as typeof fetch);
  const old = f.watch.check(), hint = f.watch.changed();
  f.answer((async () => Response.json({}, { status: 401 })) as typeof fetch);
  f.run(SESSION_CHECK_LIMIT_MS); await old; await hint;
  assert.equal(f.calls(), 2); assert.deepEqual(f.changes, [true]); assert.equal(f.timers.size, 0); f.watch.stop();
});
test("the validation deadline includes stalled JSON and stop cancels pending work and retries", async () => {
  const f = timedWatch();
  f.answer((async () => ({ ok: true, status: 200, json: () => new Promise(() => {}) })) as unknown as typeof fetch);
  const pending = f.watch.check(); await flush(); f.run(SESSION_CHECK_LIMIT_MS); await pending;
  assert.equal(f.changes.length, 0); assert.equal(f.timers.size, 1);
  f.watch.stop(); assert.equal(f.timers.size, 0); await f.watch.changed(); assert.equal(f.calls(), 1);
  const held = timedWatch(); held.answer((() => new Promise<Response>(() => {})) as typeof fetch);
  const work = held.watch.check(); held.watch.stop(); await work;
  assert.equal(held.timers.size, 0); assert.deepEqual(held.changes, []);
});

test("an incomplete successful account response cannot declare a sign-out", async () => {
  const f = timedWatch(false);
  f.answer(async () => Response.json({}));
  await f.watch.changed();
  assert.deepEqual(f.changes, []);
  assert.equal(f.timers.size, 1);
  f.answer(async () => Response.json({ user: { username: "mia" } }));
  f.run(SESSION_CHECK_RETRY_DELAYS_MS[0]);
  await flush();
  assert.deepEqual(f.changes, []);
  assert.equal(f.timers.size, 0);
  f.watch.stop();
});
