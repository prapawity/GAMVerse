import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { Server } from "@colyseus/core";
import { MEDIA_AUDIENCE_CHECK_INTERVAL_MS } from "../media/mediaAudience.js";
import { mediaAudience } from "../media/service.js";
import { OfficeRoom } from "../offices/OfficeRoom.js";

test("the realtime process compares the voice rooms with the office for as long as it runs", async () => {
  const repeating: { callback: () => void; delayMs: number }[] = [];
  mock.method(globalThis, "setInterval", (callback: () => void, delayMs: number) => { repeating.push({ callback, delayMs }); return { unref() {} }; });
  mock.method(Server.prototype, "listen", async () => {}); mock.method(console, "info", () => {});
  const people = new Map([["room", new Set(["anna"])]]); mock.method(OfficeRoom, "mediaAudiences", () => people);
  const allowed: unknown[] = []; mock.method(mediaAudience, "check", async (audiences: () => unknown) => { allowed.push(audiences()); return 0; });
  try {
    await import("./realtime.js");
    repeating.filter(({ delayMs }) => delayMs === MEDIA_AUDIENCE_CHECK_INTERVAL_MS).forEach(({ callback }) => callback());
    assert.deepEqual(allowed, [people]);
  } finally { mock.restoreAll(); }
});
