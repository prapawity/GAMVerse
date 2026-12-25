import assert from "node:assert/strict";
import test from "node:test";
import { createSessionWatch } from "./sessionWatch";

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
