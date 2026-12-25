import assert from "node:assert/strict";
import test from "node:test";
import { createRealtimeNotifier } from "./realtimeNotice.js";

const settle = () => new Promise(resolve => setTimeout(resolve, 60));

test("a stored change is never reported as failed, and the notice arrives when realtime is back", async () => {
  const tries: string[] = [];
  let down = true;
  const notify = createRealtimeNotifier(async action => { tries.push(action); if (down) throw new Error("fetch failed"); }, [5, 5, 5, 5]);
  await notify("offices/map", { officeId: "a" });
  assert.deepEqual(tries, ["offices/map"], "the first try is waited for");
  down = false;
  await settle();
  assert.deepEqual(tries, ["offices/map", "offices/map"], "one more try, and none after it arrived");
});

test("a notice that never arrives stops after the last try", async () => {
  let tries = 0;
  const notify = createRealtimeNotifier(async () => { tries += 1; throw new Error("fetch failed"); }, [1, 1, 1]);
  await notify("offices/map", { officeId: "a" });
  await settle();
  assert.equal(tries, 4);
});

test("many saves during one outage share the repeated notice, other offices keep their own", async () => {
  const later: string[] = [];
  let down = true;
  const notify = createRealtimeNotifier(async (_action, body) => { if (down) throw new Error("fetch failed"); later.push(String(body.officeId)); }, [20, 20]);
  await Promise.all([..."aaaaab"].map(officeId => notify("offices/map", { officeId })));
  down = false;
  await settle();
  assert.deepEqual(later.sort(), ["a", "b"]);
});
