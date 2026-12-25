import assert from "node:assert/strict";
import test from "node:test";
import { turnOffOthers } from "./turnOffOthers";

test("one colleague or everybody is asked for, and only a success is told as one", async () => {
  const bodies: unknown[] = [], server = (ok: boolean) => (async (_: unknown, init: RequestInit) => { bodies.push(JSON.parse(String(init.body))); return { ok }; }) as unknown as typeof fetch;
  assert.deepEqual(await turnOffOthers("", "o", "camera", { username: "ann", name: "Ann" }, server(true)), { text: ["media.otherOff", { name: "Ann" }], problem: false });
  assert.deepEqual((await turnOffOthers("", "o", "screen_share", null, server(true))).text, ["media.allScreensOff"]);
  assert.deepEqual(bodies, [{ officeId: "o", targetUsername: "ann", source: "camera", all: false }, { officeId: "o", source: "screen_share", all: true }]);
  const failed = { text: ["media.moderateFailed"], problem: true };
  assert.deepEqual(await turnOffOthers("", "o", "camera", null, server(false)), failed);
  assert.deepEqual(await turnOffOthers("", "o", "camera", null, (async () => { throw new Error("no line"); }) as typeof fetch), failed);
});
