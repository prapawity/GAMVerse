import assert from "node:assert/strict";
import { after, test } from "node:test";
import { groundHeight, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import type { Map2dProjection } from "./map2dProjection";
import { setMap2dPropAnimationTick } from "./map2dPropAnimation";
import { beginMap2dSpriteFrame, endMap2dSpriteFrame } from "./spriteCanvas";
import { drawMap2dSceneOverlay } from "./map2dSceneOverlay";
import { Map2dSceneCache, onWholePixels } from "./map2dSceneCache";

// A canvas that notes for each pixel what was drawn on it, in which order. Two frames are the same picture when every
// pixel has the same history. Pictures count as rectangles; a cleared pixel has no history.
type Box = { left: number; top: number; right: number; bottom: number };
let nextId = 0, drawn = 0;
const colours = new Map<string, number>(), colourOf = (name: string) => colours.get(name) ?? (colours.set(name, colours.size + 1), colours.get(name)!);
class FakeCanvas {
  readonly id = (nextId += 1);
  private wide = 0; private high = 0;
  pixels: number[] = [];
  get width() { return this.wide; } set width(value: number) { this.wide = value; this.pixels = new Array(this.wide * this.high).fill(0); }
  get height() { return this.high; } set height(value: number) { this.high = value; this.pixels = new Array(this.wide * this.high).fill(0); }
  private ctx: unknown;
  getContext() { return this.ctx ??= context(this); }
}
function context(canvas: FakeCanvas) {
  type State = { scale: number; clip: Box; alpha: number; mode: string };
  let state: State = { scale: 1, clip: { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 }, alpha: 1, mode: "source-over" }, path: Box[] = [];
  const saved: State[] = [];
  const boxOf = (x: number, y: number, width: number, height: number): Box => { const [a, b, c, d] = [x, y, x + width, y + height].map((value) => Math.round(value * state.scale)) as [number, number, number, number]; return { left: a, top: b, right: c, bottom: d }; };
  const each = (box: Box, change: (at: number, x: number, y: number) => void) => {
    const left = Math.max(0, box.left, state.clip.left), right = Math.min(canvas.width, box.right, state.clip.right), bottom = Math.min(canvas.height, box.bottom, state.clip.bottom);
    for (let y = Math.max(0, box.top, state.clip.top); y < bottom; y += 1) for (let x = left; x < right; x += 1) change(y * canvas.width + x, x, y);
  };
  const paint = (box: Box, what: number) => { drawn += 1; each(box, (at) => { canvas.pixels[at] = (Math.imul(canvas.pixels[at]!, 31) + what * 7919 + Math.round(state.alpha * 1000)) | 0; }); };
  let fill = "";
  return {
    canvas,
    save: () => { saved.push({ ...state }); }, restore: () => { state = saved.pop()!; },
    setTransform: (scale: number) => { state.scale = scale; },
    beginPath: () => { path = []; }, rect: (x: number, y: number, w: number, h: number) => { path.push(boxOf(x, y, w, h)); },
    clip: (rule?: string) => { if (rule || path.length !== 1) return; const [box] = path; state.clip = { left: Math.max(state.clip.left, box!.left), top: Math.max(state.clip.top, box!.top), right: Math.min(state.clip.right, box!.right), bottom: Math.min(state.clip.bottom, box!.bottom) }; },
    clearRect: (x: number, y: number, w: number, h: number) => each(boxOf(x, y, w, h), (at) => { canvas.pixels[at] = 0; }),
    fillRect: (x: number, y: number, w: number, h: number) => paint(boxOf(x, y, w, h), 100_000 + colourOf(fill)),
    drawImage: (image: FakeCanvas, ...at: number[]) => {
      // The slanted board of a door: this canvas knows no slant, its frame is enough.
      if (at.length === 2 && state.mode !== "copy") return;
      // One repeat of a painted wall. Only the stored scene is larger than a screen.
      if (at.length === 8 && image.width < 240) return paint(boxOf(at[4]!, at[5]!, at[6]!, at[7]!), image.id);
      if (at.length === 4) return paint(boxOf(at[0]!, at[1]!, at[2]!, at[3]!), image.id);
      const [sx, sy, w, h, x, y] = (at.length === 2 ? [0, 0, image.width, image.height, ...at] : at) as [number, number, number, number, number, number], from = image.pixels.slice(), wide = image.width;
      if (state.mode === "copy") canvas.pixels.fill(0);
      drawn += 1;
      const [shownWidth, shownHeight] = at.length === 8 ? [at[6]!, at[7]!] : [w, h];
      each(boxOf(x, y, shownWidth, shownHeight), (to, px, py) => { canvas.pixels[to] = from[Math.floor(((py - y) * h) / shownHeight + sy) * wide + Math.floor(((px - x) * w) / shownWidth + sx)] ?? 0; });
    },
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, measureText: () => ({ width: 30 }),
    moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, fill() {}, arc() {}, ellipse() {}, roundRect() {}, fillText() {}, strokeRect() {}, translate() {}, rotate() {}, transform() {}, scale() {},
    set globalAlpha(value: number) { state.alpha = value; }, get globalAlpha() { return state.alpha; },
    set globalCompositeOperation(value: string) { state.mode = value; }, set fillStyle(value: string) { fill = value; },
    set imageSmoothingEnabled(_value: boolean) {}, set strokeStyle(_value: string) {}, set lineWidth(_value: number) {}, set font(_value: string) {}, set textAlign(_value: string) {}, set textBaseline(_value: string) {},
  };
}
const realDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => new FakeCanvas() } });
after(() => { if (realDocument) Object.defineProperty(globalThis, "document", realDocument); else Reflect.deleteProperty(globalThis, "document"); });

const thing = (id: string, asset: string, x: number, z: number, rotation = 0): RoomLayoutProp => ({ id, asset, x, z, width: 1, depth: 0.6, rotation, collision: true });
const ASSETS = ["vx-tree-round-green", "vx-desk-computer-oak", "vx-sofa-two-teal", "vx-crate-big-oak", "vx-armchair-teal", "vx-rug-border-navy"];
const layout: RoomLayout = {
  version: 1, dimensions: { width: 80, depth: 80 }, ground: { look: "grass" }, floors: [{ id: "hill", x: 12, z: 3, width: 8, depth: 6, look: "grass", rise: 1 }], zones: [],
  walls: [{ id: "far", axis: "horizontal", x: 0, z: -2, length: 9, thickness: 0.2, height: 2.6 }, { id: "side", axis: "vertical", x: 4.5, z: 1, length: 6, thickness: 0.2, height: 2.6 }],
  doors: [{ id: "door", wallId: "far", offset: 0, width: 1.2 }],
  props: Array.from({ length: 260 }, (_, i) => thing(`thing-${i}`, ASSETS[(i * 7) % ASSETS.length]!, ((i * 37) % 60) - 30 + (i % 3) * 0.21, ((i * 53) % 44) - 22 + (i % 5) * 0.17, ((i * 3) % 4) * (Math.PI / 2))),
};
const heightAt = groundHeight(layout);
const person = (x: number, z: number, more: Partial<Map2dSceneActor> = {}): Map2dSceneActor => ({ x, z, local: false, ...more, draw: (ctx, p) => {
  const y = p.heightPx / 2 + (z - p.center.z - (heightAt(x, z) + (more.elevation ?? 0)) * 0.75) * p.pxPerM;
  ctx.fillStyle = "person"; ctx.fillRect(Math.round(p.widthPx / 2 + (x - p.center.x) * p.pxPerM - 0.4 * p.pxPerM), Math.round(y - 1.4 * p.pxPerM), Math.round(0.8 * p.pxPerM), Math.round(1.4 * p.pxPerM));
} });

/** Draws a frame with the stored picture and the same frame without it. */
function frames(size: { pxPerM: number; dpr: number }) {
  const cache = new Map2dSceneCache(), screens = [new FakeCanvas(), new FakeCanvas()] as const;
  for (const screen of screens) { screen.width = 240 * size.dpr; screen.height = 180 * size.dpr; }
  return { cache, draw: (center: { x: number; z: number }, actors: Map2dSceneActor[], nowMs: number, props = layout.props, zoom?: number) => {
    const p: Map2dProjection = onWholePixels({ ...size, ...(zoom && { pxPerM: zoom }), center, widthPx: 240, heightPx: 180, heightAt });
    const [work, usual] = screens.map((screen, i) => {
      const ctx = screen.getContext() as CanvasRenderingContext2D;
      ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0); ctx.clearRect(0, 0, 240, 180);
      drawn = 0;
      beginMap2dSpriteFrame();
      drawMap2dSceneOverlay(ctx, p, props, layout, actors, actors, nowMs, undefined, [], [], i ? undefined : { cache, still: props, moving: [], zooming: zoom !== undefined });
      endMap2dSpriteFrame();
      return drawn;
    }) as [number, number];
    const different = screens[0].pixels.filter((pixel, at) => pixel !== screens[1].pixels[at]).length;
    const empty = screens[0].pixels.filter((pixel, at) => !pixel && screens[1].pixels[at]).length;
    return { work, usual, different, empty };
  } };
}
/** The first frames paint the pictures. */
function ready(view: ReturnType<typeof frames>, at: { x: number; z: number }) { for (let i = 0; i < 400; i += 1) { const { work, usual } = view.draw(at, [], 0); if (i > 3 && work < usual) return; } assert.fail("the stored picture is never used"); }

for (const size of [{ pxPerM: 12, dpr: 1 }, { pxPerM: 13.7, dpr: 1 }, { pxPerM: 32, dpr: 1.5 }]) {
  test(`every frame of a walk looks as if all of it had been drawn, at ${size.pxPerM} px/m on a screen of ${size.dpr}`, () => {
    const view = frames(size), chair = layout.props.find(({ asset, x, z }) => asset === "vx-armchair-teal" && Math.abs(x) < 8 && Math.abs(z) < 8)!;
    ready(view, { x: 0, z: 0 });
    let short = 0;
    for (let step = 0; step < 90; step += 1) {
      // Past the wall, through the door, behind the hill and far enough that new parts of the map come into view.
      const own = { x: step * 0.31 - 6, z: Math.sin(step / 9) * 4 - 1 }, tick = Math.floor(step / 10);
      setMap2dPropAnimationTick(tick);
      const people = [person(own.x, own.z, { local: true }), person(0.2, -1.8), person(chair.x, chair.z, { seatPropId: chair.id, elevation: 0.4 })];
      const frame = view.draw(own, people, step * 100);
      assert.equal(frame.different, 0, `step ${step}`);
      if (frame.work < frame.usual * 0.7) short += 1;
    }
    setMap2dPropAnimationTick(0);
    assert.ok(short > 30, `only ${short} of 90 frames are cheaper`);
    view.cache.dispose();
  });
}

test("a changed map, a zoom and a jump across the map show at once", () => {
  const view = frames({ pxPerM: 12, dpr: 1 });
  ready(view, { x: 0, z: 0 });
  const fewer = layout.props.slice(0, 200);
  assert.equal(view.draw({ x: 0, z: 0 }, [], 0, fewer).different, 0);
  assert.equal(view.draw({ x: 24, z: -15 }, [], 0, fewer).different, 0);
  assert.equal(view.draw({ x: 24.5, z: -15 }, [], 0, layout.props).different, 0);
});

test("while the zoom moves the stored picture is scaled, fills the screen, and is sharp again at rest", () => {
  const view = frames({ pxPerM: 24, dpr: 1 }), frame = (zoom: number) => view.draw({ x: 0, z: 0 }, [person(0, 0, { local: true })], 0, layout.props, zoom);
  ready(view, { x: 0, z: 0 });
  const steps = [...Array.from({ length: 24 }, (_, i) => 24 * 0.95 ** (i + 1)), ...Array.from({ length: 24 }, (_, i) => 7 * 1.05 ** (i + 1))].map(frame);
  const cheap = steps.filter(({ work, usual }) => work < usual * 0.5).length;
  assert.ok(cheap > steps.length * 0.7, `only ${cheap} of ${steps.length} frames are cheaper`);
  // The edges of things lie on other pixels in a scaled picture; a missing side of the screen would be far more.
  for (const [i, { empty }] of steps.entries()) assert.ok(empty < 240 * 180 * 0.05, `step ${i}: ${empty} pixels are empty`);
  assert.equal(view.draw({ x: 0, z: 0 }, [], 0).different, 0);
});

test("the own person stays on one pixel while the map moves under them", () => {
  for (const widthPx of [240, 241]) for (const dpr of [1, 1.5, 2]) for (let x = 0; x < 3; x += 0.013) {
    const p = onWholePixels({ center: { x, z: 0 }, pxPerM: 13.7, widthPx, heightPx: 180, dpr });
    assert.ok(Math.abs((widthPx / 2 + (x - p.center.x) * p.pxPerM) * dpr - (widthPx * dpr) / 2) <= 0.501, `${x}`);
    assert.ok(Math.abs(p.center.x - x) * p.pxPerM * dpr <= 0.501);
  }
});
