import assert from "node:assert/strict";
import test from "node:test";
import { fixture, model, prop, surfaceDefinition, tick, vehicleDefinition } from "./mapPropVisuals.testHelpers.js";

test("progressive entry defers initial handles and cancels stale work before an edit", () => {
  const queued = new Map<string, () => void>();
  const progressive = { enqueue(key: string, _position: unknown, run: () => void) { queued.set(key, run); }, cancel(key: string) { queued.delete(key); } };
  const placed = prop("deferred"), work = fixture([placed], { progressive });
  assert.equal(work.state.deferredPropModelLoads.length, 0, "initial work waits for an active 3D frame");
  assert.equal(queued.size, 1);
  const stale = [...queued.values()][0]!;
  work.sync([{ ...placed, x: 8 }]);
  assert.equal(queued.size, 0, "changed pending work is cancelled");
  stale();
  assert.equal(work.state.deferredPropModelLoads.length, 1);
  assert.equal(work.state.deferredPropModelLoads[0]?.position.x, 38, "a delayed old job cannot replace an edit");
});

test("editor targets exist before delayed models, use the same shared collections, and keep their layer order", () => {
  const placed = prop("table", surfaceDefinition, { x: 3, z: -4, rotation: Math.PI / 2, elevation: 1 }), work = fixture([placed]);
  assert.equal(work.loaded.length, 0); assert.equal(work.state.deferredPropModelLoads.length, 1);
  assert.deepEqual(work.layers.pickTargets.children.map(child => child.type), ["Group", "Mesh"]);
  assert.equal(work.layers.selections.children[0], work.state.mapPropSelectionHighlights.get(placed.id));
  assert.deepEqual(work.layers.pickTargets.children[0]?.position.toArray(), [33, 3 + surfaceDefinition.height + 0.006, 26]);
  assert.equal(work.layers.pickTargets.children[0]?.rotation.y, placed.rotation);
  assert.equal(work.layers.collisionOverlays.children.length, 0, "raised objects have no floor blocker proxy");
  const pending = work.state.deferredPropModelLoads[0]!;
  assert.deepEqual(pending.position.toArray(), [33, 3, 26]);
  pending.start(); pending.start(); assert.equal(work.loaded.length, 1, "a pending model starts exactly once");
});
test("removing a pending prop drops its targets, deferred entry and late model without touching the scene", () => {
  const placed = prop("one"), work = fixture([placed]);
  work.start(placed.id); work.sync([]);
  assert.equal(work.state.deferredPropModelLoads.length, 0); assert.equal(work.state.mapPropSelectionHighlights.size, 0);
  assert.equal(work.layers.pickTargets.children.length + work.layers.selections.children.length + work.layers.collisionOverlays.children.length, 0);
  assert.equal(work.state.distanceCulledPropVisuals.length, 0);
  const late = model("old"); work.loaded[0]!.ready(late);
  assert.deepEqual(work.released, [late]); assert.equal(work.registered.length, 0); assert.equal(work.state.furniturePieces.length, 0);
});
test("reverse model completions after a move/rotation attach only the new pivot at the saved position", () => {
  const placed = prop("one"), work = fixture([placed]); work.start(placed.id);
  const changed = { ...placed, x: 8, z: -3, rotation: Math.PI / 2, elevation: 0.5 };
  work.sync([changed]); work.start(placed.id);
  const newest = model("new"), old = model("old"); work.loaded[1]!.ready(newest); work.loaded[0]!.ready(old);
  assert.deepEqual(work.released, [old]); assert.equal(work.state.furniturePieces.length, 1);
  const pivot = work.state.furniturePieces[0]!;
  assert.deepEqual(pivot.position.toArray(), [38, 2.5, 27]); assert.equal(pivot.rotation.y, Math.PI / 2);
  assert.equal(pivot.children[0], newest); assert.equal(pivot.userData.officeMapPropId, placed.id);
  assert.equal(newest.userData.collision, placed.collision); assert.equal(pivot.matrixAutoUpdate, false);
  assert.ok(work.state.renderedPropScales.has(placed.id));
  work.sync([]);
  assert.equal(work.unregistered[0], pivot); assert.equal(work.released[1], pivot);
  assert.equal(work.state.furniturePieces.length, 0); assert.equal(work.state.renderedPropScales.size, 0);
});
test("completions read current disposal and visibility, while real-scale models skip normalization", () => {
  const placed = prop("one"), work = fixture([placed]); work.start(placed.id); work.visible(false);
  const object = model(); object.userData.realScale = true; const before = object.position.clone();
  work.loaded[0]!.ready(object);
  const pivot = work.state.furniturePieces[0]!;
  assert.equal(pivot.visible, false); assert.equal(work.state.renderedPropScales.get(placed.id), 1); assert.deepEqual(object.position, before);
  const ended = fixture([placed]); ended.start(placed.id); ended.end();
  const late = model("ended"); ended.loaded[0]!.ready(late);
  assert.deepEqual(ended.released, [late]); assert.equal(ended.state.furniturePieces.length, 0);
});
test("box instances retain proxy ownership and release exactly once when replaced or removed", async () => {
  const placed = prop("one"), work = fixture([placed], { box: true }); work.start(placed.id);
  work.geometry[0]!.ready(); await tick();
  assert.equal(work.loaded.length, 0); assert.equal(work.state.furniturePieces.length, 0);
  assert.equal(work.state.renderedPropScales.get(placed.id), 1);
  const proxy = work.root.children.find(child => child.userData.officeMapPropId === placed.id)!;
  assert.ok(proxy); work.sync([]); work.sync([]);
  assert.deepEqual(work.releasedProxies, [proxy]); assert.equal(work.state.renderedPropScales.size, 0);
  assert.equal(work.state.distanceCulledPropVisuals.length, 0);
});
test("box geometry arriving after removal or world disposal never creates a proxy", async () => {
  for (const remove of [false, true]) {
    const placed = prop("one"), work = fixture([placed], { box: true }); work.start(placed.id);
    if (remove) work.sync([]); else work.end();
    work.geometry[0]!.ready(); await tick();
    assert.equal(work.root.children.filter(child => child.userData.officeMapPropId === placed.id).length, 0);
    assert.equal(work.state.renderedPropScales.size, 0); assert.equal(work.releasedProxies.length, 0);
  }
});
test("unchanged props preserve every handle and pending entry while changed and added props sync lights last", () => {
  const first = prop("one"), work = fixture([first]);
  const selection = work.state.mapPropSelectionHighlights.get(first.id), pending = work.state.deferredPropModelLoads[0];
  work.sync([first]); assert.equal(work.state.mapPropSelectionHighlights.get(first.id), selection); assert.equal(work.state.deferredPropModelLoads[0], pending);
  const next = [prop("two"), { ...first, x: 4 }]; work.sync(next);
  assert.equal(work.state.deferredPropModelLoads.length, 2); assert.notEqual(work.state.mapPropSelectionHighlights.get(first.id), selection);
  assert.equal(work.lightStates.at(-1), next); assert.equal(work.events.at(-1), "lights");
  const updatedSelection = work.state.mapPropSelectionHighlights.get(first.id), updatedPending = work.state.deferredPropModelLoads.find(entry => entry.propId === first.id);
  work.sync(next);
  assert.equal(work.state.mapPropSelectionHighlights.get(first.id), updatedSelection);
  assert.equal(work.state.deferredPropModelLoads.find(entry => entry.propId === first.id), updatedPending);
});
test("vehicle props get their existing editor handles but no duplicate prop model", () => {
  const vehicle = prop("car", vehicleDefinition), work = fixture([vehicle]);
  assert.equal(work.state.deferredPropModelLoads.length, 0); assert.equal(work.loaded.length, 0);
  assert.ok((work.state.movableVehicleEditHandles.get(vehicle.id)?.length ?? 0) >= 2);
  assert.ok(work.state.mapPropSelectionHighlights.has(vehicle.id));
});
test("unknown legacy assets retain catalog-free collision targets and dispose an unrecognised loaded model", () => {
  const unknown = { ...prop("legacy"), asset: "unknown-legacy-model", width: 2, depth: 3 }, work = fixture([unknown]);
  assert.equal(work.state.mapPropSelectionHighlights.size, 0); assert.equal(work.layers.pickTargets.children.length, 0);
  assert.equal(work.layers.collisionOverlays.children.length, 2); assert.equal(work.state.deferredPropModelLoads.length, 1);
  work.start(unknown.id);
  const loaded = model("unknown"); work.loaded[0]!.ready(loaded);
  assert.deepEqual(work.released, [loaded]); assert.equal(work.state.renderedPropScales.size, 0);
  assert.equal(work.state.furniturePieces.length, 0);
});

test("failed box and legacy loads retain targets until the next update and use the existing warning paths", async () => {
  const before = console.warn, warnings: unknown[][] = [];
  console.warn = (...args: unknown[]) => { warnings.push(args); };
  try {
    for (const box of [false, true]) {
      const placed = prop("one"), work = fixture([placed], { box }); work.start(placed.id);
      const error = new Error("model failed");
      if (box) { work.geometry[0]!.fail(error); await tick(); } else work.loaded[0]!.fail(error);
      assert.equal(work.state.deferredPropModelLoads[0]?.started, true);
      assert.equal(work.state.furniturePieces.length, 0); assert.ok(work.state.mapPropSelectionHighlights.has(placed.id));
      assert.equal(warnings.at(-1)?.[0], `Could not ${box ? "build" : "load"} room prop ${placed.asset}.`);
      assert.equal(warnings.at(-1)?.[1], error);
      work.sync([]); assert.equal(work.state.deferredPropModelLoads.length, 0); assert.equal(work.state.mapPropSelectionHighlights.size, 0);
    }
  } finally { console.warn = before; }
});
