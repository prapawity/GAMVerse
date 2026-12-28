import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { ArtGrid, bakeSprite, VoxelGrid } from "@gammyverse/shared";
import { artGridOf, boxModelFor } from "../../assets/boxModels/boxModels";
import { coversSitter, drawArt, quarterTurn } from "./artSprites";
import { beginMap2dSpriteFrame, endMap2dSpriteFrame } from "./spriteCanvas";
import { ART_LOOP_FRAMES, artClockFrame, blinkOn, glowStrength, steamState } from "./artMotion";

/** A stand-in for the browser's canvas that keeps the painted pixels and records what is drawn where. */
type FakeCanvas = { width: number; height: number; data: Uint8ClampedArray | null; getContext(): unknown };
const document = Object.getOwnPropertyDescriptor(globalThis, "document");
beforeEach(() => {
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: (): FakeCanvas => {
    const canvas: FakeCanvas = { width: 0, height: 0, data: null, getContext: () => ({
      createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      putImageData: ({ data, width }: { data: Uint8ClampedArray; width: number }, left: number, top: number) => {
        const all = canvas.data ??= new Uint8ClampedArray(canvas.width * canvas.height * 4);
        for (let from = 0, row = top; from < data.length; from += width * 4, row += 1) all.set(data.subarray(from, from + width * 4), (row * canvas.width + left) * 4);
      },
    }) };
    return canvas;
  } } });
});
afterEach(() => { endMap2dSpriteFrame(); if (document) Object.defineProperty(globalThis, "document", document); else Reflect.deleteProperty(globalThis, "document"); });

/** Pictures share canvases: the part that was drawn, always the same object for the same place. */
type FakePicture = Pick<FakeCanvas, "width" | "height" | "data">;
const pictures = new Map<FakeCanvas, Map<string, FakePicture>>();
function partOf(canvas: FakeCanvas, left: number, top: number, width: number, height: number): FakePicture {
  const known = pictures.get(canvas) ?? new Map<string, FakePicture>(), key = `${left}|${top}`;
  pictures.set(canvas, known);
  let part = known.get(key);
  if (!part) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let row = 0; row < height; row += 1) { const from = ((top + row) * canvas.width + left) * 4; data.set(canvas.data!.subarray(from, from + width * 4), row * width * 4); }
    known.set(key, part = { width, height, data });
  }
  return part;
}
type Drawn = { canvas: FakePicture; x: number; y: number; w: number; h: number; alpha: number; smooth: boolean };
function recorder() {
  const drawn: Drawn[] = [];
  const ctx = { globalAlpha: 1, imageSmoothingEnabled: true, drawImage(sheet: FakeCanvas, left: number, top: number, width: number, height: number, x: number, y: number, w: number, h: number) { drawn.push({ canvas: partOf(sheet, left, top, width, height), x, y, w, h, alpha: this.globalAlpha, smooth: this.imageSmoothingEnabled }); } };
  return { drawn, ctx: ctx as unknown as CanvasRenderingContext2D };
}
const place = { rotationRad: 0, x: 100, y: 200, pxPerM: 64, dpr: 1 };

test("quarter turns snap a yaw to the nearest of four facings", () => {
  assert.deepEqual([0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.3].map(quarterTurn), [0, 1, 2, 3, 0]);
});

test("the shadow is drawn on the ground, the body among people, and a rug has no shadow", () => {
  const crate = "vx-crate-big-oak", { drawn, ctx } = recorder();
  drawArt(ctx, crate, { ...place, part: "ground" });
  assert.equal(drawn.length, 1);
  const tones = new Set<string>();
  for (let i = 0; i < drawn[0]!.canvas.data!.length; i += 4) if (drawn[0]!.canvas.data![i + 3]) tones.add([...drawn[0]!.canvas.data!.slice(i, i + 4)].join());
  assert.equal(tones.size, 1, "a shadow has one colour");
  drawArt(ctx, crate, { ...place, part: "body" });
  assert.equal(drawn.length, 2);
  assert.notEqual(drawn[1]!.canvas, drawn[0]!.canvas);
  drawArt(ctx, "vx-rug-border-navy", { ...place, flat: true });
  assert.equal(drawn.length, 3, "a rug is one picture");
});

test("one picture per facing serves every zoom, with hard pixels when enlarged", () => {
  const { drawn, ctx } = recorder(), chair = "vx-chair-compact-wood-oak";
  for (const pxPerM of [64, 128, 20]) drawArt(ctx, chair, { ...place, pxPerM, part: "body" });
  assert.equal(new Set(drawn.map((d) => d.canvas)).size, 1);
  assert.deepEqual(drawn.map((d) => d.smooth), [false, false, true]);
  assert.equal(drawn[1]!.w, drawn[0]!.w * 2);
  drawArt(ctx, chair, { ...place, rotationRad: Math.PI / 2, part: "body" });
  assert.notEqual(drawn[3]!.canvas, drawn[0]!.canvas);
});

test("the canvas gets the colours of the sprite", () => {
  const { drawn, ctx } = recorder(), asset = "vx-sofa-two-teal", sprite = bakeSprite(artGridOf(boxModelFor(asset)!));
  drawArt(ctx, asset, { ...place, part: "body" });
  const { data } = drawn[0]!.canvas;
  sprite.pixels.forEach((pixel, i) => {
    if (i % 7 === 0) assert.deepEqual([...data!.slice(i * 4, i * 4 + 4)], pixel ? [(pixel >> 16) & 255, (pixel >> 8) & 255, pixel & 255, 255] : [0, 0, 0, 0]);
  });
});

test("the sprite stands with its ground centre on the given point", () => {
  const { drawn, ctx } = recorder(), asset = "vx-dining-table-four-oak", grid = artGridOf(boxModelFor(asset)!), sprite = bakeSprite(grid);
  drawArt(ctx, asset, { ...place, pxPerM: 32, part: "body" });
  assert.equal(drawn[0]!.x + sprite.originX + grid.nx / 2, place.x);
  assert.equal(drawn[0]!.y + sprite.originY + grid.nz / 2, place.y);
});

/** Runs with a clock that moves on by `stepMs` whenever somebody looks at it. */
function withClock(stepMs: number, run: (wait: (ms: number) => void) => void): void {
  const original = performance.now;
  let clock = 0;
  performance.now = () => (clock += stepMs);
  try { run((ms) => { clock += ms; }); } finally { performance.now = original; }
}

test("a frame paints new sprites only while it has time and asks to be drawn again", () => withClock(3, () => {
  const { drawn, ctx } = recorder(), assets = ["vx-desk-dual-oak", "vx-desk-computer-oak", "vx-desk-dual-walnut", "vx-desk-computer-walnut"];
  const drawFrame = () => { drawn.length = 0; beginMap2dSpriteFrame(); for (const asset of assets) drawArt(ctx, asset, { ...place, part: "body" }); return endMap2dSpriteFrame().pending; };
  assert.equal(drawFrame(), true);
  assert.equal(drawn.length, 2);
  assert.equal(drawFrame(), false);
  assert.equal(drawn.length, assets.length);
}));

test("only painting uses up the time: after a long wait in the same frame a new sprite is still painted", () => withClock(0, (wait) => {
  const { drawn, ctx } = recorder();
  beginMap2dSpriteFrame();
  wait(1000);
  assert.equal(drawArt(ctx, "vx-sofa-two-plum", { ...place, part: "body" }), true);
  assert.equal(drawn.length, 1);
  assert.equal(endMap2dSpriteFrame().pending, false);
}));

test("a whole house is painted over several frames, and looks the same as in one go", () => withClock(3, () => {
  const { drawn, ctx } = recorder(), house = "vx-building-shop-teal", whole = bakeSprite(artGridOf(boxModelFor(house)!));
  let frames = 0, pending = true;
  while (pending) {
    assert.ok((frames += 1) < 100, "it is finished at some point");
    beginMap2dSpriteFrame();
    drawArt(ctx, house, { ...place, part: "body" });
    pending = endMap2dSpriteFrame().pending;
    assert.equal(drawn.length, pending ? 0 : 1);
  }
  assert.ok(frames >= 4, `${frames} frames`);
  const { data, width } = drawn[0]!.canvas;
  assert.equal(width, whole.width);
  whole.pixels.forEach((pixel, i) => { if (i % 97 === 0) assert.equal(data![i * 4 + 3], pixel ? 255 : 0); });
}));

/** Draws a house frame by frame and tells what each frame did: "build" and "turn" are the two long steps. */
function houseFrames(house: string, isOnScreen: (frame: number) => boolean): string[][] {
  const { box } = VoxelGrid.prototype, { turned } = ArtGrid.prototype, frames: string[][] = [], { ctx } = recorder();
  const note = (what: string) => { if (!frames.at(-1)!.includes(what)) frames.at(-1)!.push(what); };
  VoxelGrid.prototype.box = function (...args) { note("build"); return box.apply(this, args); };
  ArtGrid.prototype.turned = function (quarters) { note("turn"); return turned.call(this, quarters); };
  try {
    for (let done = false; !done && frames.length < 100;) {
      frames.push([]);
      beginMap2dSpriteFrame();
      if (isOnScreen(frames.length)) done = drawArt(ctx, house, { ...place, rotationRad: Math.PI / 2, part: "body" });
      endMap2dSpriteFrame();
    }
  } finally { Object.assign(VoxelGrid.prototype, { box }); Object.assign(ArtGrid.prototype, { turned }); }
  return frames;
}

test("no frame both builds a house and turns it", () => withClock(6, () => {
  const frames = houseFrames("vx-building-shop-brick", () => true);
  assert.deepEqual(frames.filter((done) => done.length), [["build"], ["turn"]]);
}));

test("a half painted house that leaves the screen gives its memory back and starts again later", () => withClock(6, () => {
  const frames = houseFrames("vx-building-shop-stone", (frame) => frame !== 3);
  assert.deepEqual(frames.slice(0, 4).map((done) => done.includes("build")), [true, false, false, true]);
}));

test("only a frame that shows moving parts asks for the animation clock", () => {
  const { drawn, ctx } = recorder(), motion = { tick: 3, phase: 0 };
  beginMap2dSpriteFrame();
  drawArt(ctx, "vx-crate-big-oak", { ...place, motion });
  assert.equal(endMap2dSpriteFrame().moving, false);
  beginMap2dSpriteFrame();
  drawn.length = 0;
  drawArt(ctx, "vx-scifi-console-cyan", { ...place, part: "body", motion });
  assert.equal(endMap2dSpriteFrame().moving, true);
  assert.ok(drawn.length >= 2 && drawn.at(-1)!.alpha < 1, "the light is laid over the still picture");
  assert.equal(ctx.globalAlpha, 1, "and leaves the canvas as it was");
});

test("an unknown asset draws nothing", () => {
  const { drawn, ctx } = recorder();
  assert.equal(drawArt(ctx, "no-such-thing", place), false);
  assert.equal(drawn.length, 0);
});

test("a seated person is covered by armrests in front of them, not by the cushion below or the tall back", () => {
  const seat = { z: 0, y: 0.45 }, covers = coversSitter(new ArtGrid(32, 40, 32), seat), cube = (metres: number) => Math.round(metres * 32);
  assert.equal(covers(4, cube(0.7), 24), true, "armrest in front");
  assert.equal(covers(4, cube(0.7), 8), false, "armrest behind the person");
  assert.equal(covers(16, cube(0.5), 24), false, "cushion");
  assert.equal(covers(16, cube(1.0), 24), false, "tall back");
});

test("lights blink, screens pulse and steam rises and fades over the loop, shifted per prop", () => {
  assert.notEqual(blinkOn(0), blinkOn(ART_LOOP_FRAMES / 2));
  assert.ok(glowStrength(3) > 0.99 && glowStrength(9) < 0.01);
  assert.ok(steamState(10).riseM > steamState(1).riseM && steamState(10).alpha < steamState(1).alpha);
  assert.equal(artClockFrame(0, 0.5), 6);
  assert.equal(artClockFrame(-1, 0), 11);
});
