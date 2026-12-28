import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { generateVillage, inOneGo, teamHouses, type RoomLayout } from "@gammyverse/shared";
import type { Map2dFrame } from "./Map2dRenderer";
import type { SpriteDelivery } from "./spriteThreads";
import type { SpriteOrder } from "./spritePixels";

// The renderer together with its painting threads. `Worker` must be there before the modules are loaded.

type Message = { data: SpriteDelivery };
/** A thread that notes its orders and paints them when the test says so. The one for the ground answers at once. */
class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: (event: Message | { data: { id: number; picture: Uint8ClampedArray } }) => void = () => undefined;
  onerror: () => void = () => undefined;
  readonly forThings: boolean;
  waiting: SpriteOrder[] = [];
  constructor(url: URL) { this.forThings = url.pathname.endsWith("spriteBaker.worker.ts"); FakeWorker.all.push(this); }
  postMessage(order: SpriteOrder | { id?: number }) {
    if (this.forThings) { this.waiting.push(order as SpriteOrder); ordered.push((order as SpriteOrder).id); }
    else if (typeof order.id === "number") this.onmessage({ data: { id: order.id, picture: new Uint8ClampedArray(0) } });
  }
  terminate() {}
}
let ordered: string[] = [], calls: { method: string; args: unknown[] }[] = [];
const canvasWith = (log: boolean) => {
  const state: Record<string, unknown> = {}, handlers = new Map<string, unknown>();
  const ctx = new Proxy(state, { get: (target, key: string) => (key in target ? target[key] : (...args: unknown[]) => {
    if (log) calls.push({ method: key, args });
    if (key === "createImageData") return { data: new Uint8ClampedArray(Number(args[0]) * Number(args[1]) * 4) };
    return key === "measureText" ? { width: String(args[0]).replace(/\p{M}/gu, "").length * 9 } : key.startsWith("create") ? { addColorStop() {} } : undefined;
  }), set: (target, key: string, value) => Reflect.set(target, key, value) });
  return { width: 0, height: 0, style: {}, getContext: () => ctx, setAttribute() {}, focus() {}, setPointerCapture() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }), addEventListener: (type: string, handler: unknown) => { handlers.set(type, handler); } };
};
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { hardwareConcurrency: 8 } });
Object.assign(globalThis, { Worker: FakeWorker, ImageData: class {}, document: { createElement: () => canvasWith(false) } });
mock.timers.enable({ apis: ["setTimeout"] });
const { Map2dRenderer } = await import("./Map2dRenderer"), { paintSprite, spriteKey } = await import("./spritePixels");

function open(layout: RoomLayout, changes: Partial<Map2dFrame> = {}) {
  const nothing = () => {}, renderer = new Map2dRenderer(canvasWith(true) as unknown as HTMLCanvasElement, { pan: nothing, zoom: nothing, zoomOverview: nothing, walk: nothing, selectPlayer: nothing });
  const state: Map2dFrame = { visible: true, view: "2d", layout, widthM: 40, depthM: 40, configVersion: 1, projection: { center: { x: 0, z: 0 }, pxPerM: 64, widthPx: 800, heightPx: 600, dpr: 1 }, players: new Map(), localId: null, speaking: new Set(), decorations: [], nowMs: 0, deltaS: 1 / 60, ...changes };
  ordered = []; calls = [];
  return { renderer, frame: (nowMs: number, more: Partial<Map2dFrame> = {}) => { calls = []; renderer.frame({ ...state, ...more, nowMs }); } };
}
function paintOne(): boolean {
  const worker = FakeWorker.all.find(({ forThings, waiting }) => forThings && waiting.length);
  if (!worker) return false;
  const order = worker.waiting.shift()!;
  worker.onmessage({ data: { key: spriteKey(order), pixels: inOneGo(paintSprite(order)) } });
  return true;
}
const thing = (id: string, asset: string, x: number, z = 0) => ({ id, asset, x, z, width: 1, depth: 1, rotation: 0, collision: true });
const plain = (props: RoomLayout["props"]): RoomLayout => ({ version: 1, dimensions: { width: 80, depth: 40 }, ground: { look: "grass" }, floors: [], zones: [], walls: [], doors: [], props });

test("the navigation picture borrows completed ground and waits behind visible sprites without reordering them", async () => {
  const { pictureBases } = await import("./mapPictureBase");
  const { waitingForArt } = await import("./artSprites");
  const layout = plain([{ ...thing("far", "vx-sofa-two-plum", -18), rotation: Math.PI }, { ...thing("near", "vx-chair-compact-wood-oak", 0), rotation: Math.PI }]);
  const { frame, renderer } = open(layout);
  frame(0);
  const base = pictureBases.get(layout)!;
  assert.ok(base.ground.completedOverview);
  const before = [...ordered];
  assert.ok(waitingForArt(base.sprites));
  assert.deepEqual(ordered, before);
  while (paintOne());
  assert.equal(waitingForArt(base.sprites), false);
  frame(100, { projection: { center: { x: 4, z: 1 }, pxPerM: 64, widthPx: 800, heightPx: 600, dpr: 1 } });
  assert.equal(pictureBases.get(layout), base);
  renderer.suspend();
  assert.equal(pictureBases.has(layout), false);
  renderer.dispose();
});

test("one frame has everything on the screen painted, nearest to its middle first, then the rest of the map, nearest first", () => {
  // On the map in another order than their distance. The screen is 12.5 m wide.
  const { frame, renderer } = open(plain([thing("d", "vx-sofa-two-teal", 30), thing("b", "vx-crate-big-oak", -4), thing("e", "vx-desk-dual-walnut", -36), thing("a", "vx-desk-computer-oak", 1), thing("c", "vx-desk-dual-oak", 20)]));
  frame(0);
  assert.ok(ordered.length > 0, "the frame itself hands out the orders");
  while (paintOne());
  assert.deepEqual(ordered, ["vx-desk-computer-oak", "vx-crate-big-oak", "vx-desk-dual-oak", "vx-sofa-two-teal", "vx-desk-dual-walnut"]);
  renderer.dispose();
});

test("whoever moves the map gets what is there next, before the rest of the map", () => {
  const { frame, renderer } = open(plain([thing("a", "vx-chair-compact-wood-oak", 0), thing("b", "vx-bench-slat-oak", 12), thing("c", "vx-crate-wood-oak", 18), thing("d", "vx-rug-border-navy", 24), thing("e", "vx-tree-round-green", -36)]));
  frame(0);
  const before = ordered.length;
  assert.ok(before > 1 && !ordered.includes("vx-tree-round-green"), ordered.join(" "));
  frame(100, { projection: { center: { x: -36, z: 0 }, pxPerM: 64, widthPx: 800, heightPx: 600, dpr: 1 } });
  assert.equal(ordered[before], "vx-tree-round-green");
  while (paintOne());
  renderer.dispose();
});

test("when a picture arrives the map is drawn again and shows it", () => {
  const { frame, renderer } = open(plain([thing("one", "vx-sofa-two-plum", 0)])), pictures = () => calls.filter(({ method }) => method === "drawImage").length;
  let nowMs = 0;
  // Until the floor is complete and nothing changes any more.
  do frame((nowMs += 100)); while (calls.length && nowMs < 20_000);
  assert.equal(calls.length, 0, "a still map is not drawn again");
  assert.ok(paintOne());
  frame((nowMs += 100));
  assert.ok(pictures() > 0, "nobody has moved, and still it is drawn");
  const withThing = pictures();
  frame((nowMs += 100), { layout: plain([]) });
  assert.ok(pictures() < withThing, "the picture of the thing was among them");
  renderer.dispose();
});

test("the names of the village are drawn, and the name of a person makes way for the board of a house", () => {
  const { layout } = generateVillage({ teamCount: 2, peoplePerTeam: 4, seed: 1, teamNames: ["Bakers", "Sailors"], language: "en" }), house = teamHouses(layout).find(({ name }) => name === "Sailors")!;
  const place = (text: string) => { const { args } = calls.find((call) => call.method === "fillText" && call.args[0] === text) ?? { args: [] }; return { x: Number(args[1]), y: Number(args[2]) }; };
  const view = { center: { x: house.area.x, z: house.area.z - house.area.depth / 2 }, pxPerM: 32, widthPx: 800, heightPx: 600, dpr: 1 }, { frame, renderer } = open(layout, { projection: view });
  frame(0);
  const board = place("Sailors");
  assert.ok(board.x > 0 && board.y > 0);
  // Somebody so far south of the board that the name over the head would lie on it.
  const at = (clear: boolean) => { const x = view.center.x + (board.x - 400) / 32 + (clear ? 9 : 0); return { x, z: view.center.z + (board.y - 300) / 32 + 2.2, rotation: 0, username: "ann", displayName: "Ann", characterId: "character-pm-jimmy" }; };
  frame(100, { players: new Map([["ann", at(true)]]) });
  const beside = place("Ann");
  assert.ok(Math.abs(beside.y - board.y) < 30, `without the board the name is at ${beside.y}, the board at ${board.y}`);
  renderer.dispose();
  const second = open(layout, { projection: view });
  second.frame(0, { players: new Map([["ann", at(false)]]) });
  const name = place("Ann");
  assert.ok(Math.abs(name.y - board.y) >= 28, `the name at ${name.y}, the board at ${board.y}`);
  second.renderer.dispose();
});

test("trees go on beyond the border of a village", () => {
  const { layout } = generateVillage({ teamCount: 2, peoplePerTeam: 4, seed: 1 }), { width } = layout.dimensions!, count = (props: RoomLayout["props"]) => {
    while (paintOne());
    const look = () => { const one = open({ ...layout, props }, { projection: { center: { x: -width / 2 - 20, z: -30 }, pxPerM: 24, widthPx: 800, heightPx: 1200, dpr: 1 } }); one.frame(0); return one; };
    const painting = look();
    while (paintOne());
    painting.renderer.dispose();
    // The first frame of a map draws every thing by itself.
    const { renderer } = look();
    const { length } = calls.filter(({ method, args }) => method === "drawImage" && args.length === 9);
    renderer.dispose();
    return length;
  };
  // The view ends 3 m before the border, so only what stands beyond it is on the screen.
  const trees = layout.props.filter(({ asset, x }) => asset.startsWith("gv-tree-") && x < -width / 2 + 10);
  assert.ok(trees.length > 5 && count(trees) > count([]), `${count(trees)} pictures, ${count([])} without trees`);
});

test("the 2D renderer uses authoritative interaction reach and redraws when reach changes", () => {
  const board = { ...thing("board", "vx-desk-dual-birch", 2), interaction: { kind: "note" as const, title: "Plan", text: "Plan" } };
  const local = { x: 2, z: 0, rotation: 0, username: "alice", displayName: "Alice", characterId: "character-female-a", manualMoving: false };
  const { frame, renderer } = open(plain([board]), { players: new Map([["me", local]]), localId: "me", authoritativeLocal: { x: -5, z: 0, rotation: 0 } });
  const prompt = () => calls.some(call => call.method === "fillText" && String(call.args[0]).startsWith("X ·"));
  let nowMs = 0;
  do {
    frame((nowMs += 100));
    assert.equal(prompt(), false, "predicted reach cannot offer an action");
    while (paintOne());
  } while (calls.length && nowMs < 20_000);
  assert.equal(calls.length, 0, "the scene has settled before the server changes reach");
  frame(nowMs, { authoritativeLocal: { x: 2, z: 0, rotation: 0 } });
  assert.equal(prompt(), true, "server reach alone redraws a stationary local figure");
  renderer.dispose();
});
