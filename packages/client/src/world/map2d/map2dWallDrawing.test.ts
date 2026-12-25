import assert from "node:assert/strict";
import test from "node:test";
import { ART_VOXELS_PER_M, doorLeaves, groundHeight, WALL_REPEAT_PX, type RoomLayout } from "@gammyverse/shared";
import { doorLeafReach, map2dWallDrawItems, type Map2dActorPoint } from "./map2dWallDrawing";
import { MAP2D_VERTICAL_LIFT_RATIO, type Map2dProjection } from "./map2dProjection";

type Area = { left: number; right: number; top: number; bottom: number };
/** `holes`: what was cut out of the canvas at that moment. `pictureFrom`: the column of the picture at the left edge. */
type Fill = Area & { alpha: number; holes: readonly Area[]; pictureFrom?: number };

/** Records what is painted on the screen. Pictures count as filled rectangles. */
function recorder() {
  const fills: Fill[] = [];
  const area = (left: number, top: number, width: number, height: number): Area => ({ left, right: left + width, top, bottom: top + height });
  const add = (left: number, top: number, width: number, height: number, pictureFrom?: number) => { fills.push({ ...area(left, top, width, height), alpha: ctx.globalAlpha, holes, ...(pictureFrom === undefined ? {} : { pictureFrom }) }); };
  const saved: { alpha: number; holes: readonly Area[] }[] = [];
  let holes: readonly Area[] = [], path: Area[] = [];
  const ctx = {
    globalAlpha: 1, fillStyle: "", strokeStyle: "", lineWidth: 1, imageSmoothingEnabled: false,
    save() { saved.push({ alpha: ctx.globalAlpha, holes }); }, restore() { ({ alpha: ctx.globalAlpha, holes } = saved.pop()!); },
    rect(...at: [number, number, number, number]) { path.push(area(...at)); }, clip() { holes = [...holes, ...path.slice(1)]; },
    fillRect: add, drawImage(_image: unknown, ...at: number[]) { if (at.length === 8) add(at[4]!, at[5]!, at[6]!, at[7]!, at[0]); },
    transform() {}, beginPath() { path = []; }, moveTo() {}, lineTo() {}, stroke() {},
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

test("a fence over a deck stands on the ground everywhere and shows one pattern without a jump", () => withCanvases(() => {
  const layout: RoomLayout = { ...layoutWith("horizontal"), dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, floors: [{ id: "deck", x: 0, z: 0, width: 3, depth: 3, look: "deck" }] };
  const { ctx, fills } = recorder(), pxPerM = ART_VOXELS_PER_M, middlePx = 200, heightAt = groundHeight(layout), p = { ...projection(pxPerM), widthPx: middlePx * 2, heightPx: middlePx * 2, heightAt };
  for (const item of map2dWallDrawItems(layout)) item.draw(ctx, p);
  const pictures = fills.filter(({ pictureFrom }) => pictureFrom !== undefined).sort((a, b) => a.left - b.left), wallLeft = middlePx - 5 * pxPerM;
  assert.deepEqual([pictures[0]!.left, pictures.at(-1)!.right], [wallLeft, middlePx + 5 * pxPerM]);
  for (const { left, right, bottom, pictureFrom } of pictures) {
    assert.equal(pictureFrom, (left - wallLeft) % WALL_REPEAT_PX);
    assert.equal(bottom, Math.round(middlePx + 0.1 * pxPerM - heightAt(((left + right) / 2 - middlePx) / pxPerM, 0) * MAP2D_VERTICAL_LIFT_RATIO * pxPerM));
  }
  assert.equal(new Set(pictures.map(({ bottom }) => bottom)).size, 2, "higher on the deck");
}));

test("a wall in front of the own character turns see-through, one behind it does not", () => withCanvases(() => {
  const alphas = (z: number) => { const { ctx, fills } = recorder(); for (const item of map2dWallDrawItems(layoutWith("horizontal"))) item.draw(ctx, projection(20), [{ x: 0, z, local: true }]); return new Set(fills.map((fill) => fill.alpha)); };
  assert.deepEqual([...alphas(-0.5)], [0.25]);
  assert.deepEqual([...alphas(1)], [1]);
}));

test("whoever walks through a side door is seen as a whole, while the wall stays above and below them", () => withCanvases(() => {
  const layout = layoutWith("vertical", [{ id: "side", wallId: "wall", offset: 0, width: 1.2 }]), pxPerM = 40, open = new Map([["side", 1]]);
  /** Whether a piece of wall is painted at this place of the wall's middle line, `m` metres down the map. */
  const wallAt = (m: number, people: Map2dActorPoint[]) => {
    const { ctx, fills } = recorder(), y = CENTRE_PX + m * pxPerM, holds = (area: Area) => area.left <= CENTRE_PX && area.right >= CENTRE_PX && area.top <= y && area.bottom > y;
    for (const item of map2dWallDrawItems(layout)) item.draw(ctx, projection(pxPerM), people, open);
    return fills.some((fill) => holds(fill) && !fill.holes.some(holds));
  };
  const face = -0.45, shoes = 0.1;
  assert.ok(wallAt(face, []) && wallAt(shoes, []), "the wall behind the door reaches over the doorway");
  for (const people of [[{ x: 0, z: 0 }], [{ x: 0.3, z: 0.1, local: true }], [{ x: 0, z: -0.2 }, { x: 0.1, z: 0.05 }]]) {
    assert.ok(!wallAt(face, people) && !wallAt(shoes - 0.05, people), JSON.stringify(people));
    assert.ok(wallAt(0.3, people) && wallAt(2, people), "below them the wall is there");
    assert.ok(wallAt(-0.9, people), "the wall on the far side of the doorway is behind them anyway");
  }
  assert.ok(wallAt(0.5, [{ x: 0.4, z: 1.2 }]) && wallAt(face, [{ x: 1.2, z: 0 }]), "beside the wall nobody is covered");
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
