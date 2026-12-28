import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { PLAIN_WORDS, PlainError, plainText, requestJson } from "./plainRequest";

const answering = (response: Response | Error) => (async () => { if (response instanceof Error) throw response; return response; }) as typeof fetch;
const ask = (response: Response | Error, more: { signIn?: boolean; offline?: boolean } = {}) => requestJson("/offices", { failure: "Could not load your offices.", fetcher: answering(response), signIn: more.signIn, offline: () => more.offline ?? false });
const failureOf = async (promise: Promise<unknown>) => { try { await promise; } catch (cause) { assert.ok(cause instanceof PlainError, String(cause)); return cause; } throw new assert.AssertionError({ message: "expected a failure" }); };

test("no internet, a server that does not answer and a refusal are three plain sentences", async () => {
  assert.equal((await failureOf(ask(new TypeError("Failed to fetch"), { offline: true }))).message, PLAIN_WORDS.offline);
  for (const away of [new TypeError("Failed to fetch"), new Response("<!doctype html><title>Bad gateway</title>", { status: 502 }), new Response("<html>", { status: 200 })]) {
    assert.deepEqual([(await failureOf(ask(away))).message], [PLAIN_WORDS.away]);
  }
  assert.equal((await failureOf(ask(Response.json({ error: "This office is full." }, { status: 403 })))).message, "This office is full.");
  assert.equal((await failureOf(ask(new Response("<html>", { status: 500 })))).message, "Could not load your offices.");
  assert.deepEqual(await ask(Response.json({ offices: [] })), { offices: [] });
  assert.deepEqual(await ask(new Response(null, { status: 204 })), {});
});

test("401 means the sign-in ended, except where a password was asked for", async () => {
  const refused = () => Response.json({ error: "The sign-in name or the password is not right.", reason: "paused", suggestion: "somsri2" }, { status: 401 });
  const ended = await failureOf(ask(refused()));
  assert.deepEqual([ended.message, ended.failure.kind], [PLAIN_WORDS.signedOut, "signedOut"]);
  const wrong = await failureOf(ask(refused(), { signIn: true }));
  const { answer, ...said } = wrong.failure;
  assert.deepEqual([wrong.message, said], ["The sign-in name or the password is not right.", { kind: "refused", status: 401, reason: "paused", suggestion: "somsri2" }]);
  assert.equal((answer as { reason: string }).reason, "paused");
});

test("a request that hangs ends after its limit, and one that is no longer wanted ends quietly", async () => {
  const hanging = ((_url: string, init: RequestInit) => new Promise((_resolve, reject) => { init.signal!.addEventListener("abort", () => reject(init.signal!.reason)); })) as unknown as typeof fetch;
  assert.equal((await failureOf(requestJson("/auth/me", { failure: "x", fetcher: hanging, limitMs: 10, offline: () => false }))).message, PLAIN_WORDS.away);
  const gone = new AbortController(), request = requestJson("/auth/me", { failure: "x", fetcher: hanging, signal: gone.signal });
  gone.abort();
  await assert.rejects(request, { name: "AbortError" });
});

test("a browser without the newer ways to stop a request gets its answer all the same", async () => {
  const newer = AbortSignal as unknown as Record<string, unknown>, kept = { any: newer.any, timeout: newer.timeout };
  newer.any = undefined; newer.timeout = undefined;
  try {
    const page = new AbortController();
    assert.deepEqual(await requestJson("/auth/me", { failure: "x", fetcher: answering(Response.json({ user: "mia" })), signal: page.signal }), { user: "mia" });
  } finally { Object.assign(newer, kept); }
});

test("a fault in our own code is not called a silent server", async () => {
  const circle: Record<string, unknown> = {}; circle.self = circle;
  await assert.rejects(requestJson("/offices", { method: "POST", body: circle, failure: "x", fetcher: answering(Response.json({})) }), (cause) => !(cause instanceof PlainError));
});

test("texts of the browser and the program never reach a person, our own sentences do", () => {
  assert.equal(plainText(new Error("Only the owner can do this."), "Fallback.", false), "Only the owner can do this.");
  assert.equal(plainText(new TypeError("Failed to fetch"), "Fallback.", false), PLAIN_WORDS.away);
  assert.equal(plainText(new SyntaxError("Unexpected token '<'"), "Fallback.", false), PLAIN_WORDS.away);
  assert.equal(plainText(new TypeError("Failed to fetch"), "Fallback.", true), PLAIN_WORDS.offline);
  for (const cause of [new DOMException("Permission denied by system", "NotAllowedError"), new RangeError("Invalid array length"), Object.assign(new Error("ECONNRESET"), { code: "x" }), new Error(""), "text", null]) {
    assert.equal(plainText(cause, "Fallback.", false), "Fallback.");
  }
});

/** The filter itself, and the voice log. What voice shows is tested in media/mediaControlError.test.ts and media/voiceRoomSession.test.ts. */
const NOT_ON_SCREEN = ["entry/plainRequest.ts", "media/voiceRoomSession.ts"];
test("no screen shows the text of an unknown error", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !NOT_ON_SCREEN.includes(file.replaceAll("\\", "/")));
  assert.ok(files.length > 100, "the folder was found");
  const showing = files.filter((file) => /instanceof Error \? \w+\.message|as Error\)\.message|\(cause: Error\) =>|String\((cause|error)\)/.test(readFileSync(join(root, file), "utf8")));
  assert.deepEqual(showing, []);
});
