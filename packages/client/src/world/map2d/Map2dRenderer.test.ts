import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { RoomLayout } from "@gammyverse/shared";
import { Map2dRenderer, type Map2dFrame, type Map2dListener } from "./Map2dRenderer";

type Drawn = { image: unknown; args: number[]; smooth: unknown };
type Call = { method: string; args: unknown[] };
let drawn: Drawn[] = [], calls: Call[] = [];
/** A canvas that notes every picture drawn on it, and every call. */
function fakeCanvas(log?: Drawn[]) {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (target, key: string) => key in target ? target[key] : (...args: unknown[]) => {
      if (log) calls.push({ method: key, args });
      if (key === "drawImage") log?.push({ image: args[0], args: args.slice(1) as number[], smooth: target.imageSmoothingEnabled });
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
Object.assign(globalThis, { ImageData: class {} });
beforeEach(() => { drawn = []; calls = []; Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => fakeCanvas() } }); });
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
/** Shows the map until nothing is left to paint. Then `drawn` and `calls` hold one whole picture of it. */
function paintAll({ renderer, frame }: ReturnType<typeof open>, changes: Partial<Map2dFrame> = {}): void {
  let whole = { drawn, calls };
  for (let i = 0; i < 500; i += 1) {
    drawn.length = calls.length = 0;
    renderer.frame({ ...frame, ...changes, nowMs: 0 });
    if (!calls.length) { drawn.push(...whole.drawn); calls.push(...whole.calls); return; }
    whole = { drawn: [...drawn], calls: [...calls] };
  }
  assert.fail("it is never finished");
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

/** A painted room with a wall, a door in it and a table. */
const room = (name: string): RoomLayout => ({
  version: 1, dimensions: { width: 20, depth: 20 }, ground: { look: "grass" }, floors: [], zones: [{ id: "room", name, kind: "meeting", x: 0, z: 0, width: 8, depth: 6, color: "#ffffff" }],
  walls: [{ id: "far", axis: "horizontal", x: 0, z: -3, length: 8, thickness: 0.2, height: 2.6 }], doors: [{ id: "door", wallId: "far", offset: 3, width: 1.2 }],
  props: [{ id: "table", asset: "vx-dining-table-four-oak", x: -2, z: 1, width: 1.5, depth: 1, rotation: 0, collision: true }],
});
const ann = { ...person(0, -2.65), username: "ann", displayName: "Ann" };

test("the name of a room hangs behind the people in front of it, and their names keep clear of it", () => {
  const place = (text: string) => { const at = calls.findIndex(({ method, args }) => method === "fillText" && args[0] === text); return { at, y: Number(calls[at]?.args[2]) }; };
  const show = (name: string) => { const map = open({ layout: { ...room(name), props: [] }, players: new Map([["ann", ann]]) }); paintAll(map, { projection: { ...map.frame.projection, center: { x: 0, z: -3 } } }); map.renderer.dispose(); return { sign: place(name), tag: place("Ann") }; };
  const { sign, tag } = show("Library"), pictures = calls.flatMap(({ method }, i) => (method === "drawImage" ? [i] : [])), without = show("");
  assert.ok(sign.at > 0 && pictures.at(-2)! > sign.at && pictures.at(-3)! < sign.at, "the wall, the sign, the person and their shadow");
  assert.ok(Math.abs(without.tag.y - sign.y) < 20, "a name would be where the sign is");
  assert.ok(Math.abs(tag.y - sign.y) >= 20, `the name at ${tag.y}, the sign at ${sign.y}`);
});

test("a press on a name on the map opens the person and does not walk there", () => {
  const opened: string[] = [], walked: object[] = [];
  const map = open({ players: new Map([["ann", { ...person(0, 0), displayName: "Ann with a rather long name" }]]) }, { selectPlayer: (id) => { opened.push(id); }, walk: (at) => { walked.push(at); } });
  paintAll(map);
  const { args: [, x, y] } = calls.find(({ method, args }) => method === "fillText" && String(args[0]).startsWith("Ann"))!;
  // Far beside the body, but still on the name.
  const press = (clientX: number, clientY: number) => { for (const type of ["pointerdown", "pointerup"]) map.canvas.handlers.get(type)!({ button: 0, pointerId: 1, clientX, clientY, shiftKey: false }); };
  press(Number(x) + 60, Number(y));
  assert.deepEqual([opened, walked.length], [["ann"], 0]);
  press(Number(x) + 250, Number(y));
  assert.equal(walked.length, 0);
  press(Number(x) + 250, Number(y));
  assert.deepEqual([opened.length, walked.length], [1, 1]);
  map.renderer.dispose();
});

test("a click in the props editor picks the thing under the pointer", () => {
  const picked: (string | null)[] = [], map = open({ layout: room("Library"), editProps: true }, { editClick: (_point, prop) => { picked.push(prop); } });
  map.renderer.frame(map.frame);
  for (const [x, z] of [[-2, 1], [3, 2]] as const) for (const type of ["pointerdown", "pointerup"])
    map.canvas.handlers.get(type)!({ button: 0, pointerId: 1, clientX: 400 + x * 64, clientY: 300 + z * 64, shiftKey: false });
  assert.deepEqual(picked, ["table", null]);
  map.renderer.dispose();
});

test("ground, walls, doors, things and people all have hard pixels where they fit the screen, and none have in between", () => {
  const smooth = (dpr: number, pxPerM: number, thenPxPerM = pxPerM) => {
    const map = open({ layout: room("Library"), players: new Map([["ann", ann]]) }), view = { ...map.frame.projection, dpr, pxPerM };
    paintAll(map, { projection: view });
    if (thenPxPerM !== pxPerM) { drawn.length = 0; map.renderer.frame({ ...map.frame, projection: { ...view, pxPerM: thenPxPerM } }); }
    map.renderer.dispose();
    // The first one is the small picture of the whole ground, which always lies under the sharp ones.
    assert.equal(drawn[0]!.smooth, true);
    assert.ok(drawn.length > 8, `${drawn.length} pictures`);
    return [...new Set(drawn.slice(1).map((one) => one.smooth))];
  };
  assert.deepEqual(smooth(2, 16), [false], "zoomed out on a fine screen: one pixel of it for each of the art");
  assert.deepEqual(smooth(1, 64, 40), [true], "in the middle of a zoom");
});

test("only people who can be seen keep the map moving, down to a shoulder at the edge of the screen", () => {
  const redraws = (x: number, z: number) => {
    const { renderer, frame } = open({ players: new Map([["dancer", { ...person(x, z), dancing: true }]]) });
    let count = 0;
    for (let nowMs = 0; nowMs < 3000; nowMs += 100) { calls.length = 0; renderer.frame({ ...frame, nowMs, deltaS: 0.1 }); if (nowMs >= 1000 && calls.length) count += 1; }
    renderer.dispose();
    return count;
  };
  const leftEdgeM = -400 / 64, bottomEdgeM = 300 / 64;
  assert.ok(redraws(0, 0) > 5);
  assert.ok(redraws(leftEdgeM - 0.2, 0) > 5, "a shoulder");
  assert.ok(redraws(0, bottomEdgeM + 1.5) > 5, "a head");
  assert.equal(redraws(leftEdgeM - 5, 0), 0);
  assert.equal(redraws(0, bottomEdgeM + 6), 0);
});

test("suspending a retained map cancels captured clicks and editor moves", () => {
  for (const editProps of [false, true]) {
    let actions = 0;
    const h = open({ editProps }, { walk: () => { actions += 1; }, editClick: () => { actions += 1; }, editMove: () => { actions += 1; }, zoom: () => { actions += 1; } });
    h.renderer.frame(h.frame);
    h.canvas.handlers.get("pointerdown")!({ button: 0, pointerId: 1, clientX: 400, clientY: 300, shiftKey: false });
    h.renderer.suspend();
    h.canvas.handlers.get("pointerup")!({ button: 0, pointerId: 1, clientX: 400, clientY: 300 });
    h.canvas.handlers.get("wheel")!({ deltaY: 10, clientX: 400, clientY: 300, preventDefault() {} });
    assert.equal(actions, 0, "hidden canvases cannot commit an action after a switch");
    h.renderer.dispose();
  }
});
test("opening a sidebar cannot shift the followed map projection", () => {
 const map = open({following:true, localId:"me", players:new Map([["me",person(0,0)]])});
 const before={...map.renderer.frame(map.frame)!};
 const after=map.renderer.frame({...map.frame, freeBox:{left:500,top:0,right:800,bottom:600},aside:{x:250,y:0}});
 assert.deepEqual(after,before);
 map.renderer.dispose();
});
