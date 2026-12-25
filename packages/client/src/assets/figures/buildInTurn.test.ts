import assert from "node:assert/strict";
import { test } from "node:test";
import { buildInTurn } from "./buildInTurn";

const busy = (ms: number) => { const until = performance.now() + ms; while (performance.now() < until); };

test("many builds at once leave room for other work in between, and keep their order", async () => {
  let ticks = 0, done = 0;
  const other = setInterval(() => { if (done < 12) ticks += 1; }, 1);
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => buildInTurn(() => { busy(4); done += 1; return i; })));
  clearInterval(other);
  assert.deepEqual(results, Array.from({ length: 12 }, (_, i) => i));
  assert.ok(ticks >= 3, `other work ran ${ticks} times`);
});

test("one failing build does not stop the others", async () => {
  const [broken, fine] = await Promise.allSettled([buildInTurn(() => { throw new Error("broken"); }), buildInTurn(() => "fine")]);
  assert.equal(broken!.status, "rejected");
  assert.deepEqual(fine, { status: "fulfilled", value: "fine" });
});
