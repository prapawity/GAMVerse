import assert from "node:assert/strict";
import test from "node:test";
import { InstancedMesh } from "three";
import { fixture, model, prop, treeDefinition } from "./mapPropVisuals.testHelpers.js";

const trees = (count: number) => Array.from({ length: count }, (_, index) => prop(`tree-${index}`, treeDefinition, { x: index * 5, z: 0 }));
test("progressive scenery waits for its frame and pending removals cannot load stale templates or handles", () => {
  const queued = new Map<string, () => void>();
  const progressive = { enqueue(key: string, _position: unknown, run: () => void) { queued.set(key, run); }, cancel(key: string) { queued.delete(key); } };
  const work = fixture(trees(4), { progressive });
  assert.equal(work.batches.length, 0);
  assert.equal(queued.size, 5);
  const stale = [...queued.values()];
  work.sync([]);
  assert.equal(queued.size, 0);
  for (const run of stale) run();
  assert.equal(work.batches.length, 0);
  assert.equal(work.state.mapPropSelectionHighlights.size, 0);
});
test("scenery batch priority uses its nearest placement instead of its saved array order", () => {
  const positions: { x: number; z: number }[] = [];
  const progressive = { enqueue(key: string, position: { x: number; z: number }) { if (key.startsWith("scenery:")) positions.push(position); }, cancel() {} };
  fixture(trees(4).map((tree, index) => ({ ...tree, x: [100, 5, 50, 2][index]! })), { progressive });
  assert.equal(positions.length, 1);
  assert.equal(positions[0]?.x, 2);
});
test("three-to-four scenery switches individual pending models into one batch and drops late individuals", () => {
  const initial = trees(3), work = fixture(initial);
  work.start(initial[0]!.id); work.start(initial[1]!.id);
  assert.equal(work.loaded.length, 2); assert.equal(work.batches.length, 0);
  work.sync(trees(4));
  assert.equal(work.batches.length, 1); assert.equal(work.batches[0]?.syncInstalled, true);
  assert.equal(work.state.deferredPropModelLoads.length, 0);
  const first = model("old-1"), second = model("old-2"); work.loaded[1]!.ready(second); work.loaded[0]!.ready(first);
  assert.deepEqual(work.released, [second, first]);
  work.batches[0]!.ready(model("batch"));
  assert.ok(work.state.furniturePieces.length > 0);
  assert.ok(work.state.furniturePieces.every(object => object.name.startsWith("Instanced scenery ")));
});
test("replacing a batch while its template is pending rejects the old slot and attaches only the latest one", () => {
  const initial = trees(4), work = fixture(initial);
  assert.equal(work.batches[0]?.syncInstalled, true, "sync is installed before a loader can complete synchronously");
  const changed = initial.map((value, index) => index === 0 ? { ...value, x: 2, rotation: 0.5 } : value);
  work.sync(changed);
  assert.equal(work.batches.length, 2);
  const old = model("old-batch"); work.batches[0]!.ready(old);
  assert.deepEqual(work.released, [old]); assert.equal(work.state.furniturePieces.length, 0);
  work.batches[1]!.ready(model("new-batch"));
  assert.ok(work.state.furniturePieces.length > 0);
  const retained = [...work.state.furniturePieces];
  work.sync(changed);
  assert.equal(work.batches.length, 2); assert.deepEqual(work.state.furniturePieces, retained);
});
test("four-to-three scenery removes instance buffers and visibility listeners before restoring individual loads", () => {
  const work = fixture(trees(4)); work.batches[0]!.ready(model("batch"));
  const batches = [...work.state.furniturePieces], instances: InstancedMesh[] = []; let releasedBuffers = 0;
  for (const batch of batches) batch.traverse(child => { if (child instanceof InstancedMesh) { instances.push(child); child.addEventListener("dispose", () => { releasedBuffers++; }); } });
  work.sync(trees(3));
  assert.ok(releasedBuffers > 0); assert.ok(batches.every(batch => batch.parent === null));
  const counts = instances.map(instance => instance.count);
  work.context.scene.roadsideScenery.update({ x: 1000, z: 1000 }, false);
  assert.deepEqual(instances.map(instance => instance.count), counts, "removed batches have no remaining visibility callbacks");
  assert.equal(work.state.furniturePieces.length, 0); assert.equal(work.state.deferredPropModelLoads.length, 3);
  work.sync([]);
  assert.equal(work.state.deferredPropModelLoads.length, 0); assert.equal(work.state.mapPropSelectionHighlights.size, 0);
});
test("batch templates completed after removal or whole-world teardown are disposed instead of attached", () => {
  for (const removal of [false, true]) {
    const work = fixture(trees(4));
    if (removal) work.sync([]); else work.end();
    const late = model("late-batch"); work.batches[0]!.ready(late);
    assert.deepEqual(work.released, [late]); assert.equal(work.state.furniturePieces.length, 0);
  }
});

test("a failed scenery template keeps the slot empty until a changed placement requests its replacement", () => {
  const before = console.warn, warnings: unknown[][] = []; console.warn = (...args: unknown[]) => { warnings.push(args); };
  try {
    const initial = trees(4), work = fixture(initial), error = new Error("batch failed");
    work.batches[0]!.fail(error);
    assert.deepEqual(warnings, [[`Could not load instanced scenery ${treeDefinition.asset}.`, error]]);
    assert.equal(work.state.furniturePieces.length, 0);
    work.sync(initial); assert.equal(work.batches.length, 1);
    work.sync(initial.map((value, index) => index === 0 ? { ...value, rotation: 1 } : value));
    assert.equal(work.batches.length, 2);
    work.batches[1]!.ready(model("replacement")); assert.ok(work.state.furniturePieces.length > 0);
  } finally { console.warn = before; }
});
