import assert from "node:assert/strict";
import test from "node:test";
import { groundHeight, type RoomLayoutProp } from "@gammyverse/shared";
import { Map2dRenderer } from "./Map2dRenderer";
import { beginMap2dPropMove, drawMap2dSelectedProps, map2dPropMoveTarget, pickMap2dProp } from "./map2dPropEditing";
import { worldToScreen, type Map2dPoint, type Map2dProjection } from "./map2dProjection";

const prop = (id: string, x: number, width: number, depth: number, rotation = 0): RoomLayoutProp =>
  ({ id, asset: "vx-crate-big-oak", x, z: 0, width, depth, rotation, collision: true });

const flat: Map2dProjection = { center: { x: 0, z: 0 }, pxPerM: 50, widthPx: 1000, heightPx: 800, dpr: 1 };
const on = (place: Map2dPoint) => worldToScreen(flat, place);

test("a click picks the smallest prop under the pointer, so a lamp on a desk wins over the desk", () => {
  const desk = prop("desk", 0, 2, 1), lamp = prop("lamp", 0.5, 0.3, 0.3);
  assert.equal(pickMap2dProp([desk, lamp], flat, on({ x: 0.5, z: 0 }))?.id, "lamp");
  assert.equal(pickMap2dProp([desk, lamp], flat, on({ x: -0.8, z: 0 }))?.id, "desk");
  assert.equal(pickMap2dProp([desk, lamp], flat, on({ x: 3, z: 0 })), null);
});
test("quarter-turned props are picked by their rotated footprint", () => {
  const bench = prop("bench", 0, 3, 0.5, Math.PI / 2);
  assert.equal(pickMap2dProp([bench], flat, on({ x: 0, z: 1.2 }))?.id, "bench");
  assert.equal(pickMap2dProp([bench], flat, on({ x: 1.2, z: 0 })), null);
});

test("dragging a prop keeps the grab point under the pointer; empty map starts no move", () => {
  const desk = prop("desk", 4, 2, 1);
  const move = beginMap2dPropMove([desk], flat, on({ x: 4.5, z: 0.2 }));
  assert.equal(move?.id, "desk");
  assert.deepEqual(map2dPropMoveTarget(move!, flat, on({ x: 10.5, z: 3.2 })), { x: 10, z: 3 });
  assert.equal(beginMap2dPropMove([desk], flat, on({ x: 0, z: 0 })), null);
});

test("clicking the upper part of a tall sprite (north of its footprint) still picks it", () => {
  const crate = prop("crate", 0, 1, 1);
  assert.equal(pickMap2dProp([crate], flat, on({ x: 0, z: -0.8 }))?.id, "crate");
  assert.equal(pickMap2dProp([crate], flat, on({ x: 0, z: 0.8 })), null, "south of the footprint is empty map");
});

test("on and beside a hill the frame, the menu and the click agree, and a prop taken by its top does not jump", (t) => {
  const before = globalThis.document;
  t.after(() => { globalThis.document = before; });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } as unknown as Document;
  const layout = { version: 1 as const, dimensions: { width: 40, depth: 40 }, ground: { look: "grass" as const }, floors: [{ id: "hill", x: 0, z: 0, width: 12, depth: 6, look: "grass" as const, rise: 1.5 }], zones: [], walls: [], doors: [], props: [] as RoomLayoutProp[] };
  const view: Map2dProjection = { ...flat, heightAt: groundHeight(layout) };
  // Near the far edge of the hill, and in front of the hill with its picture reaching over it.
  for (const z of [-2.4, 3.6]) {
    const tree: RoomLayoutProp = { id: "tree", asset: "vx-tree-round-green", x: 0, z, width: 1.5, depth: 1, rotation: 0, collision: true };
    const frames: number[][] = [], ctx = new Proxy({} as CanvasRenderingContext2D, { get: (_target, key) => (...args: number[]) => { if (key === "rect") frames.push(args); }, set: () => true });
    drawMap2dSelectedProps(ctx, view, [tree], ["tree"]);
    const [left, top, width, height] = frames[0]!.map((value, i) => value + (i < 2 ? 3 : -6)) as [number, number, number, number], middle = left + width / 2;
    for (const [y, hit] of [[top - 6, false], [top + 2, true], [top + height - 2, true], [top + height + 6, false]] as const) assert.equal(pickMap2dProp([tree], view, { x: middle, y }) !== null, hit, `tree at ${z}, ${y - top} px below the top of ${height}`);
    const target = map2dPropMoveTarget(beginMap2dPropMove([tree], view, { x: middle, y: top + 2 })!, view, { x: middle, y: top + 2 });
    assert.ok(Math.hypot(target.x - tree.x, target.z - tree.z) < 0.05, `it stays at ${z} until the pointer moves`);
    const canvas = { style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => null, getBoundingClientRect: () => ({ left: 0, top: 0 }) } as unknown as HTMLCanvasElement, nothing = () => {};
    const renderer = new Map2dRenderer(canvas, { pan: nothing, zoom: nothing, zoomOverview: nothing, walk: nothing, selectPlayer: nothing });
    renderer.frame({ visible: true, view: "2d", layout: { ...layout, props: [tree] }, widthM: 40, depthM: 40, configVersion: 1, projection: flat, players: new Map(), localId: null, speaking: new Set(), decorations: [], nowMs: 0, deltaS: 0 });
    assert.ok(Math.abs(renderer.propMenuAnchor("tree")!.y - top) <= 1, "the menu sits on the upper edge of the frame");
  }
});
