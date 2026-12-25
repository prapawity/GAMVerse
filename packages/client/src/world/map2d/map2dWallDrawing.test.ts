import assert from "node:assert/strict";
import test from "node:test";
import { doorLeaves, type RoomLayout } from "@gammyverse/shared";
import { doorLeafReach, map2dWallDrawItems } from "./map2dWallDrawing";
import { MAP2D_VERTICAL_LIFT_RATIO, type Map2dProjection } from "./map2dProjection";

type Fill = { left: number; right: number; top: number; bottom: number; alpha: number };

/** Records what is painted on the screen. Pictures count as filled rectangles. */
function recorder() {
  const fills: Fill[] = [];
  const add = (left: number, top: number, width: number, height: number) => { fills.push({ left, right: left + width, top, bottom: top + height, alpha: ctx.globalAlpha }); };
  const saved: number[] = [];
  const ctx = {
    globalAlpha: 1, fillStyle: "", strokeStyle: "", lineWidth: 1, imageSmoothingEnabled: false,
    save() { saved.push(ctx.globalAlpha); }, restore() { ctx.globalAlpha = saved.pop() ?? 1; },
    fillRect: add, drawImage(_image: unknown, ...at: number[]) { if (at.length === 8) add(at[4]!, at[5]!, at[6]!, at[7]!); },
    transform() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, fills };
}
const canvases = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} }) }) };
function withCanvases(run: () => void) {
  const before = globalThis.document;
  Object.assign(globalThis, { document: canvases });
  try { run(); } finally { Object.assign(globalThis, { document: before }); }
}

const HEIGHT_M = 2, CENTRE_PX = 100;
const layoutWith = (axis: "horizontal" | "vertical", doors: RoomLayout["doors"] = []): RoomLayout => ({ version: 1, props: [], zones: [], walls: [{ id: "wall", axis, x: 0, z: 0, length: 10, thickness: 0.2, height: HEIGHT_M, color: "#63bbd0" }], doors });
const projection = (pxPerM: number): Map2dProjection => ({ center: { x: 0, z: 0 }, pxPerM, widthPx: CENTRE_PX * 2, heightPx: CENTRE_PX * 2, dpr: 1 });

test("a doorway stays clear of wall at every zoom", () => withCanvases(() => {
  const layout = layoutWith("horizontal", [{ id: "opening", wallId: "wall", offset: 0, width: 2, kind: "opening" }]);
  for (const pxPerM of [4, 12, 32]) {
    const { ctx, fills } = recorder();
    for (const item of map2dWallDrawItems(layout)) item.draw(ctx, projection(pxPerM));
    assert.ok(fills.length > 4, "walls are painted on both sides");
    // The posts stand inside the opening, three art pixels wide.
    const clear = (2 - (3 / 32) * 2) * pxPerM / 2 - 1;
    for (const fill of fills) assert.ok(fill.right <= CENTRE_PX - clear || fill.left >= CENTRE_PX + clear, `at ${pxPerM} px/m a wall reaches into the doorway: ${JSON.stringify(fill)}`);
  }
}));

test("the face of a wall stands on its near edge and is as tall as the sprites beside it", () => withCanvases(() => {
  const { ctx, fills } = recorder(), pxPerM = 20;
  for (const item of map2dWallDrawItems(layoutWith("horizontal"))) item.draw(ctx, projection(pxPerM));
  const ground = CENTRE_PX + 0.1 * pxPerM, face = fills[0]!;
  assert.equal(face.bottom, ground);
  assert.equal(face.bottom - face.top, HEIGHT_M * MAP2D_VERTICAL_LIFT_RATIO * pxPerM);
}));

test("a wall in front of the own character turns see-through, one behind it does not", () => withCanvases(() => {
  const alphas = (z: number) => { const { ctx, fills } = recorder(); for (const item of map2dWallDrawItems(layoutWith("horizontal"))) item.draw(ctx, projection(20), [{ x: 0, z, local: true }]); return new Set(fills.map((fill) => fill.alpha)); };
  assert.deepEqual([...alphas(-0.5)], [0.25]);
  assert.deepEqual([...alphas(1)], [1]);
}));

test("an open leaf reaches into its room, and a side door that stands open lies at its hinge", () => {
  const layout: RoomLayout = {
    version: 1, props: [], zones: [{ id: "room", name: "Room", kind: "meeting", x: 0, z: -3, width: 8, depth: 6, color: "#ffffff" } as RoomLayout["zones"][number]],
    walls: [{ id: "room-wall-s", axis: "horizontal", x: 0, z: 0, length: 8, thickness: 0.2, height: 2.6 }], doors: [{ id: "room-entrance-s", wallId: "room-wall-s", offset: 0, width: 1.2 }],
  };
  const [leaf] = doorLeaves(layout), closed = doorLeafReach(leaf!, 0), open = doorLeafReach(leaf!, 1);
  assert.ok(Math.abs(closed.dz) < 1e-9 && closed.dx > 0.9, "closed it lies in the wall");
  assert.ok(open.dz < -0.9, "open it points north, into the room");
  const side = layoutWith("vertical", [{ id: "side", wallId: "wall", offset: 0, width: 1.2 }]), leafDepth = (progress: number) => map2dWallDrawItems(side).at(-1)!.depth(new Map([["side", progress]]));
  assert.ok(leafDepth(0) > 0.45 && leafDepth(1) < -0.4 && leafDepth(0.5) < leafDepth(0) && leafDepth(0.5) > leafDepth(1), "it moves from the far end of the doorway to the hinge");
});
