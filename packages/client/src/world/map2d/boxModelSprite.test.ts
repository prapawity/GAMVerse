import assert from "node:assert/strict";
import { test } from "node:test";
import type { Box } from "../../assets/boxModels/boxModelTypes";
import { groundFootprint, paintOrder, projectBoxFaces, quarterTurn, turnBoxes } from "./boxModelSprite";

const seat: Box = [0, 0.4, 0, 0.5, 0.1, 0.5, "#ff0000"];
const back: Box = [0, 0.5, 0.2, 0.5, 0.5, 0.1, "#00ff00"];

test("quarter turns snap a yaw to the nearest of four facings", () => {
  assert.deepEqual([0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.3].map(quarterTurn), [0, 1, 2, 3, 0]);
});

test("turning a box a quarter moves it like the 3D rotation.y and swaps its width and depth", () => {
  assert.deepEqual(turnBoxes([back], 1)[0], [0.2, 0.5, 0, 0.1, 0.5, 0.5, "#00ff00"]);
  assert.deepEqual(turnBoxes([back], 2)[0]!.slice(0, 3), [0, 0.5, -0.2]);
});

test("each box draws a top and a darker front face, nearer boxes last", () => {
  const faces = projectBoxFaces([back, seat]);
  assert.equal(faces.length, 4);
  assert.equal(faces[0]!.color.startsWith("rgb("), true, "front faces are shaded");
  assert.equal(faces[3]!.color, "#00ff00", "the backrest (nearer the viewer at +z) paints last");
  const seatTop = faces[1]!;
  assert.ok(seatTop.bottom < 0.25 && seatTop.top < seatTop.bottom, "the seat top lifts above its ground line");
});

test("the ground shadow covers the turned footprint", () => {
  assert.deepEqual(groundFootprint([seat, back]), { x: 0, z: 0, halfW: 0.25, halfD: 0.25 });
});

test("a bed's blanket paints over the base it lies on, even though the base reaches further forward", () => {
  const base: Box = [0, 0.06, 0, 1, 0.2, 2, "#eeeeee"];
  const blanket: Box = [0, 0.44, 0.37, 0.97, 0.05, 1.2, "#4a7fd0"];
  const headboard: Box = [0, 0, -0.95, 1, 0.9, 0.1, "#eeeeee"];
  const order = paintOrder([blanket, headboard, base]);
  assert.ok(order.indexOf(base) < order.indexOf(blanket));
  assert.ok(order.indexOf(base) < order.indexOf(headboard), "the taller headboard standing in the base paints after it");
});

test("line work scales with the 32 px art grid and outlines take each part's own dark tone", async () => {
  const { artPixelPx, darken } = await import("./boxModelSprite");
  assert.equal(artPixelPx(64), 2);
  assert.equal(artPixelPx(20), 1);
  const dark = darken("#e05a47", 0.38).match(/\d+/g)!.map(Number);
  assert.ok(dark[0]! > dark[1]! && dark[0]! < 0xe0, "a red part gets a dark red outline, not a grey one");
});

test("cyan light strips pulse: models with cyan parts glow on a slow per-prop cycle", async () => {
  const { boxModelGlows, glowPulse } = await import("./boxModelSprite");
  assert.equal(boxModelGlows("vx-scifi-console-cyan"), true, "a console with cyan screens glows");
  assert.equal(boxModelGlows("vx-crate-big-oak"), false);
  assert.ok(glowPulse(0, 0) === 0.5 && glowPulse(3, 0) > 0.99, "peaks a quarter of the 12-frame loop in");
});

test("a seated person gets the seat's low front parts drawn over them, not its tall back", async () => {
  const { seatFrontBoxes } = await import("./boxModelSprite");
  const armrest: Box = [0.4, 0.45, 0, 0.16, 0.25, 0.9, "#ffffff"];
  const backrest: Box = [0, 0.45, 0.35, 0.9, 0.55, 0.2, "#ffffff"];
  const cushion: Box = [0, 0.45, -0.04, 0.6, 0.1, 0.7, "#ffffff"];
  const front = seatFrontBoxes([armrest, backrest, cushion], 0, { x: 0, z: -0.04, y: 0.45 });
  assert.ok(front.includes(armrest) || front.some((b) => b[0] === 0.4), "armrest wraps the person");
  assert.ok(!front.some((b) => b[4] === 0.55), "the tall backrest stays behind");
  assert.ok(!front.some((b) => b[4] === 0.1), "the cushion under the person never covers them");
  const bedBase: Box = [0, 0.06, 0, 1, 0.2, 2, "#ffffff"], mattress: Box = [0, 0.26, 0.02, 0.94, 0.18, 1.9, "#ffffff"];
  assert.deepEqual(seatFrontBoxes([bedBase, mattress], 0, { x: 0, z: 0, y: 0.62 }), [], "a lying person is not hidden by the bed under them");
});

test("lamps throw a light pool: models with a warm shade colour count as lamps", async () => {
  const { hasLampLight } = await import("./boxModelSprite");
  const { boxModelBoxes } = await import("../../assets/boxModels/boxModels");
  assert.equal(hasLampLight(boxModelBoxes("vx-lamp-floor-oak")!), true);
  assert.equal(hasLampLight(boxModelBoxes("vx-dining-table-four-oak")!), false);
});

test("G3: the ground part holds the contact shadow and the body part never does", async () => {
  const { drawBoxModel } = await import("./boxModelSprite");
  const { boxModelBoxes } = await import("../../assets/boxModels/boxModels");
  const fills = (part: "body" | "ground") => {
    const colors: string[] = [];
    let fill = "";
    const ctx = { set fillStyle(v: string) { fill = v; }, get fillStyle() { return fill; }, save() {}, restore() {}, fillRect() { colors.push(fill); } } as unknown as CanvasRenderingContext2D;
    drawBoxModel(ctx, "vx-crate-big-oak", boxModelBoxes("vx-crate-big-oak")!, 0, 100, 100, 64, false, 0, part);
    return colors;
  };
  const isShadow = (color: string) => color.startsWith("rgba(28, 20, 48");
  assert.ok(fills("ground").some(isShadow) && fills("ground").every(isShadow));
  assert.ok(!fills("body").some(isShadow));
});

test("zooming reuses sprites: nearby scales share one cached size", async () => {
  const { spriteScaleBucket } = await import("./boxModelSprite");
  assert.equal(spriteScaleBucket(32), 32);
  assert.equal(spriteScaleBucket(32.4), spriteScaleBucket(33.1), "a smooth zoom step paints no new sprite");
  assert.ok(new Set(Array.from({ length: 200 }, (_, i) => spriteScaleBucket(16 + i * 0.08))).size <= 5, "a full zoom doubling paints at most five sizes");
});

test("new prop sprites are built over multiple frames and reuse another scale while waiting", async () => {
  const { beginMap2dSpriteFrame, endMap2dSpriteFrame, drawBoxModel } = await import("./boxModelSprite");
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  let created = 0, drawn = 0;
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => { created++; return { width: 0, height: 0, getContext: () => null }; } } });
  const ctx = { drawImage() { drawn++; } } as unknown as CanvasRenderingContext2D;
  const draw = (scale: number) => { for (const id of ["frame-budget-a", "frame-budget-b", "frame-budget-c"]) drawBoxModel(ctx, id, [seat], 0, 0, 0, scale); };
  try {
    beginMap2dSpriteFrame(); draw(32);
    assert.equal(created, 2);
    assert.equal(endMap2dSpriteFrame(), true);
    beginMap2dSpriteFrame(); draw(32);
    assert.equal(created, 3);
    assert.equal(endMap2dSpriteFrame(), false);
    drawn = 0;
    beginMap2dSpriteFrame(); draw(64);
    assert.equal(endMap2dSpriteFrame(), true);
    assert.equal(drawn, 3, "the delayed sprite uses its cached smaller version");
    beginMap2dSpriteFrame(); draw(64);
    assert.equal(endMap2dSpriteFrame(), false);
  } finally {
    endMap2dSpriteFrame();
    if (original) Object.defineProperty(globalThis, "document", original); else Reflect.deleteProperty(globalThis, "document");
  }
});

test("paint order stays fast for voxel models with thousands of boxes", async () => {
  const { paintOrder } = await import("./boxModelSprite");
  const boxes: Box[] = [];
  for (let x = 0; x < 16; x += 1) for (let y = 0; y < 12; y += 1) for (let z = 0; z < 16; z += 1) boxes.push([x / 16, y / 16, z / 16, 1 / 16, 1 / 16, 1 / 16, "#888888"]);
  const start = performance.now();
  const order = paintOrder(boxes);
  assert.equal(order.length, boxes.length);
  assert.ok(performance.now() - start < 1500, "3,072 boxes sort in well under the old O(n³) tens of seconds");
  const index = new Map(order.map((box, i) => [box, i]));
  const back = boxes.find((b) => b[0] === 0 && b[1] === 0 && b[2] === 0)!, front = boxes.find((b) => b[0] === 0 && b[1] === 0 && b[2] === 15 / 16)!;
  assert.ok(index.get(back)! < index.get(front)!, "boxes further back paint first");
});
