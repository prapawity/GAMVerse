import assert from "node:assert/strict";
import test from "node:test";
import { TrackSource } from "livekit-server-sdk";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";
import { createConnectionCheckTickets } from "../media/service.js";
import { CHECKS_PER_WINDOW, connectionCheckEndpoint } from "./connectionCheckEndpoint.js";

Object.assign(process.env, { LIVEKIT_URL: "wss://media.test", LIVEKIT_API_KEY: "key", LIVEKIT_API_SECRET: "a-secret-that-is-long-enough-for-tests" });
const OFFICE = "6ab38a35-5227-4e93-99e1-d23624810a7b";
type Ticket = { sub: string; name?: string; exp: number; nbf: number; roomConfig?: { maxParticipants: number }; video: { room: string; canPublish: boolean; canPublishSources?: string[]; canSubscribe: boolean; canPublishData: boolean } };
const read = (token: string) => JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()) as Ticket;

function call({ member = true, signedIn = true, mint = createConnectionCheckTickets as () => ReturnType<typeof createConnectionCheckTickets> } = {}) {
  const handler = connectionCheckEndpoint({
    session: async request => signedIn ? { username: request.header("cookie") ?? "anna", role: "user" } as never : null,
    officeRole: async (_username, officeId) => member && officeId === OFFICE ? "user" : null, mint, voiceAnswers: async () => true,
  });
  return async (body: unknown = { officeId: OFFICE }, username = "anna") => {
    const answer = { status: 200, body: undefined as unknown };
    const response = { setHeader() {}, status(code: number) { answer.status = code; return response; }, json(value: unknown) { answer.body = value; } };
    await handler({ body, header: () => username } as unknown as HttpRequest, response as unknown as HttpResponse);
    return answer as { status: number; body: { voiceAnswers: boolean | null; url: string; speak: string; listen: string; error?: string } };
  };
}

test("the listening ticket cannot send, the sending ticket cannot listen, and both are for one room of their own", async () => {
  const { status, body } = await call()();
  assert.equal(status, 200); assert.equal(body.url, "wss://media.test"); assert.equal(body.voiceAnswers, true);
  const speak = read(body.speak), listen = read(body.listen);
  assert.deepEqual([speak.video.canPublish, speak.video.canSubscribe, speak.video.canPublishData], [true, false, false]);
  assert.deepEqual(speak.video.canPublishSources, [TrackSource[TrackSource.MICROPHONE]!.toLowerCase()]);
  assert.deepEqual([listen.video.canPublish, listen.video.canSubscribe, listen.video.canPublishData], [false, true, false]);
  assert.equal(speak.video.room, listen.video.room); assert.match(speak.video.room, /^check-[0-9a-f]{32}$/);
  assert.equal(speak.roomConfig?.maxParticipants, 2);
  for (const ticket of [speak, listen]) assert.ok(ticket.exp - Date.now() / 1_000 <= 61, "short");
  assert.doesNotMatch(JSON.stringify([speak, listen]), /anna/, "the tickets do not name the person");
});

test("every check has another room", async () => {
  const check = call();
  assert.notEqual(read((await check()).body.speak).video.room, read((await check()).body.speak).video.room);
});

test("only signed-in members of the office get tickets", async () => {
  let minted = 0; const mint = async () => { minted++; return { url: "u", speak: "s", listen: "l" }; };
  assert.equal((await call({ signedIn: false, mint })()).status, 401);
  assert.equal((await call({ member: false, mint })()).status, 403);
  assert.equal((await call({ mint })({ officeId: "../other" })).status, 400);
  assert.equal((await call({ mint })({ officeId: OFFICE, room: "office-1-meeting-2" })).status, 400, "nobody names a room");
  assert.equal(minted, 0);
});

test("one person can test three times a minute; others are not held back", async () => {
  const check = call();
  for (let time = 0; time < CHECKS_PER_WINDOW; time++) assert.equal((await check()).status, 200);
  const refused = await check();
  assert.equal(refused.status, 429); assert.match(refused.body.error!, /Try again in/);
  assert.equal((await check(undefined, "ben")).status, 200);
});
