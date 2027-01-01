import assert from "node:assert/strict";
import { test } from "node:test";
import { createBoxModelObject, loadBoxModelGeometry, loadBoxModelObject } from "./boxModels";
import { modelShapeOf } from "./modelGrids";
import type { ModelDelivery } from "./modelThread";

test("the 3D badminton model retains the thin central net strand", () => {
  const { position } = modelShapeOf("activity-badminton");
  assert.ok(position.some((x, i) => i % 3 === 0 && x > 0 && x < 0.01 && position[i + 1] > 0.8));
});

type ThreadScope = { onmessage?: (event: { data: string }) => void; postMessage(delivery: ModelDelivery): void };

/** Runs the real worker file in this process, one message per turn as a browser does. */
class FakeWorker {
  static orders: string[] = [];
  static current: FakeWorker;
  static deaf = false;
  onmessage: (event: { data: ModelDelivery }) => void = () => undefined;
  onerror: () => void = () => undefined;
  constructor(url: URL) { assert.match(url.pathname, /modelBuilder\.worker\.ts$/); FakeWorker.current = this; }
  postMessage(id: string) { FakeWorker.orders.push(id); if (!FakeWorker.deaf) setTimeout(() => scope.onmessage!({ data: id }), 0); }
  terminate() {}
}
const scope: ThreadScope = { postMessage: (data) => FakeWorker.current.onmessage({ data }) };
Object.assign(globalThis, { Worker: FakeWorker, self: scope });
await import("./modelBuilder.worker");

const SOFA = "vx-sofa-two-teal", CHAIR = "vx-chair-compact-wood-oak", TABLE = "vx-meeting-table-eight-oak";

test("the second thread builds a model once, however many props ask for it", async () => {
  const [first, second] = await Promise.all([loadBoxModelGeometry(SOFA), loadBoxModelGeometry(SOFA)]);
  assert.equal(first, second);
  assert.equal(await loadBoxModelGeometry(SOFA), first);
  assert.deepEqual(FakeWorker.orders, [SOFA]);
  assert.deepEqual(first.getAttribute("position").array, modelShapeOf(SOFA).position);
  assert.equal((createBoxModelObject(SOFA).children[0] as unknown as { geometry: unknown }).geometry, first, "the page does not build it again");
});

test("a model that cannot be built fails alone", async () => {
  await assert.rejects(loadBoxModelGeometry("no-such-model"));
  assert.ok((await loadBoxModelObject(CHAIR)).children.length);
  assert.deepEqual(FakeWorker.orders.slice(1), ["no-such-model", CHAIR]);
});

test("when the thread cannot run, the page builds what is waiting and everything after", async () => {
  FakeWorker.deaf = true;
  const waiting = loadBoxModelGeometry(TABLE);
  FakeWorker.current.onerror();
  assert.ok((await waiting).index!.count > 0);
  const ordersBefore = FakeWorker.orders.length;
  assert.ok((await loadBoxModelGeometry("vx-bed-single-teal")).index!.count > 0);
  assert.equal(FakeWorker.orders.length, ordersBefore);
});
