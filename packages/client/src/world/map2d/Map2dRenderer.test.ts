import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { Map2dRenderer, type Map2dFrame, type Map2dListener } from "./Map2dRenderer";

type Drawn = { image: unknown; args: number[] };
let drawn: Drawn[] = [];
/** A canvas that notes every picture drawn on it. */
function fakeCanvas(log?: Drawn[]) {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (target, key: string) => key in target ? target[key] : (...args: unknown[]) => {
      if (key === "drawImage") log?.push({ image: args[0], args: args.slice(1) as number[] });
      if (key === "createImageData") return { data: new Uint8ClampedArray(Number(args[0]) * Number(args[1]) * 4) };
      return key === "measureText" ? { width: String(args[0]).length * 8 } : key.startsWith("create") ? { addColorStop() {} } : undefined;
    },
    set: (target, key, value) => Reflect.set(target, key, value),
  });
  const handlers = new Map<string, (event: object) => void>();
  return { width: 0, height: 0, style: {}, handlers, getContext: () => ctx, setAttribute() {}, focus() {}, setPointerCapture() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }),
    addEventListener: (type: string, handler: (event: object) => void) => { handlers.set(type, handler); } };
}
const realDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
beforeEach(() => { drawn = []; Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => fakeCanvas() } }); });
afterEach(() => { if (realDocument) Object.defineProperty(globalThis, "document", realDocument); else Reflect.deleteProperty(globalThis, "document"); });

function open(changes: Partial<Map2dFrame>, listener: Partial<Map2dListener> = {}) {
  const canvas = fakeCanvas(drawn), nothing = () => {};
  const renderer = new Map2dRenderer(canvas as unknown as HTMLCanvasElement, { pan: nothing, zoom: nothing, zoomOverview: nothing, walk: nothing, selectPlayer: nothing, ...listener });
  const frame: Map2dFrame = {
    visible: true, view: "2d", layout: null, widthM: 40, depthM: 40, configVersion: 1, projection: { center: { x: 0, z: 0 }, pxPerM: 64, widthPx: 800, heightPx: 600, dpr: 1 },
    players: new Map(), localId: null, speaking: new Set(), decorations: [], nowMs: 0, deltaS: 1 / 60, ...changes,
  };
  return { renderer, frame, canvas };
}
const person = (x: number, z: number) => ({ x, z, rotation: 0, username: `at ${x}`, displayName: `At ${x}`, characterId: "character-pm-jimmy" });

test("with reduced motion people stand still, also while somebody else walks", () => {
  /** How many different pictures of the standing person are drawn in six seconds. */
  const pictures = (reduceMotion: boolean) => {
    const { renderer, frame } = open({ idleAnimationsEnabled: true, reduceMotion }), seen = new Set<unknown>();
    for (let nowMs = 0; nowMs < 6000; nowMs += 100) {
      drawn.length = 0;
      renderer.frame({ ...frame, nowMs, players: new Map([["walks", person(2 + nowMs / 1000, 2)], ["stands", person(-3, 0)]]) });
      const bodies = drawn.filter(({ args: [x = 0, , width = 0, height = 0] }) => x < 208 && x + width > 208 && width < 100 && height > 60);
      for (const { image } of bodies) seen.add(image);
    }
    renderer.dispose();
    return seen.size;
  };
  assert.equal(pictures(true), 1);
  assert.ok(pictures(false) > 1, "otherwise they breathe");
});

test("after the wheel the zoom comes to rest on sharp pixels around the place that was zoomed at", () => {
  const zooms: number[] = [], view = { center: { x: 0, z: 0 }, pxPerM: 96, widthPx: 800, heightPx: 600, dpr: 1 }, pointer = { x: 700, y: 100 };
  // The owner of the zoom and of the middle of the view, as WorldCanvas is.
  const { renderer, frame, canvas } = open({ projection: view }, { zoom: (pxPerM) => { zooms.push(pxPerM); view.pxPerM = pxPerM; }, pan: (center) => { view.center = center; } });
  const show = (nowMs: number) => { view.center = renderer.frame({ ...frame, nowMs })!; }, under = () => ({ x: view.center.x + (pointer.x - 400) / view.pxPerM, z: view.center.z + (pointer.y - 300) / view.pxPerM });
  show(0);
  const before = under();
  canvas.handlers.get("wheel")!({ clientX: pointer.x, clientY: pointer.y, deltaY: 100, ctrlKey: false, preventDefault() {} });
  for (let nowMs = 16; nowMs < 1000; nowMs += 16) show(nowMs);
  assert.equal(view.pxPerM, 64);
  assert.equal(zooms[0]! > 64 && zooms.at(-1), 64, "its owner hears of the wheel and of the whole glide");
  assert.ok(Math.hypot(under().x - before.x, under().z - before.z) < 1e-6, "the place under the pointer has not moved");
  for (let i = 0; i < 20; i += 1) canvas.handlers.get("wheel")!({ clientX: pointer.x, clientY: pointer.y, deltaY: -100, ctrlKey: false, preventDefault() {} });
  assert.equal(view.pxPerM, 160, "as large as it goes, which is sharp as it is");
  for (let nowMs = 1000; nowMs < 2000; nowMs += 16) show(nowMs);
  const middle = { ...view.center };
  view.pxPerM = 120;
  for (let nowMs = 2000; nowMs < 3000; nowMs += 16) show(nowMs);
  assert.deepEqual([view.pxPerM, view.center], [128, middle], "the buttons zoom around the middle, wherever the wheel was used before");
  renderer.dispose();
});
