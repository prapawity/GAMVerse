import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { ART_MODELS, groundHeight, PLAYER_RADIUS_M, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import { throwsLight } from "./map2dLights";
import type { Map2dProjection } from "./map2dProjection";
import { placeMap2dRoomSigns } from "./map2dRoomLabels";
import { drawMap2dSceneOverlay } from "./map2dSceneOverlay";

const realDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
beforeEach(() => Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} }) }) } }));
afterEach(() => { if (realDocument) Object.defineProperty(globalThis, "document", realDocument); else Reflect.deleteProperty(globalThis, "document"); });

const view: Map2dProjection = { center: { x: 0, z: 0 }, pxPerM: 48, widthPx: 960, heightPx: 720, dpr: 1 };
/** The names of the canvas calls in order; only a door leaf uses `lineTo`. */
function recorder() {
  const calls: string[] = [];
  const ctx = new Proxy({} as CanvasRenderingContext2D, { get: (_target, method: string) => () => { calls.push(method); }, set: () => true });
  return { ctx, calls };
}

test("somebody who walks through an open side door is in front of the leaf, and behind it when it is closed", () => {
  const layout: RoomLayout = {
    version: 1, props: [], zones: [], walls: [{ id: "wall", axis: "vertical", x: 0, z: 0, length: 8, thickness: 0.2, height: 2.6 }], doors: [{ id: "door", wallId: "wall", offset: 0, width: 1.2 }],
  };
  const { ctx, calls } = recorder(), person: Map2dSceneActor = { x: 0, z: 0.05, local: true, draw: () => { calls.push("person"); } };
  const inFront = (nowMs: number) => { calls.length = 0; drawMap2dSceneOverlay(ctx, view, [], layout, [person], [person], nowMs); return calls.indexOf("person") > calls.lastIndexOf("lineTo"); };
  assert.equal(inFront(0), false, "the closed leaf fills the doorway and covers whoever is not through it");
  for (let nowMs = 100; nowMs < 2000; nowMs += 100) inFront(nowMs);
  assert.equal(inFront(2000), true);
  assert.ok(calls.includes("lineTo"), "the open leaf is still drawn");
});

test("behind a hill everything is cut off at its edge, and what lies on the hill is not touched", () => {
  const prop = (id: string, asset: string, z: number): RoomLayoutProp => ({ id, asset, x: 0, z, width: 1, depth: 0.5, rotation: 0, collision: false });
  const layout: RoomLayout = {
    version: 1, dimensions: { width: 20, depth: 20 }, ground: { look: "grass" }, floors: [{ id: "hill", x: 0, z: 0, width: 8, depth: 6, look: "grass", rise: 1 }], zones: [], walls: [], doors: [],
    props: [prop("behind", "vx-tree-round-green", -3.6), prop("rug", "vx-rug-border-navy", -2.4), prop("on", "vx-tree-round-green", 1)],
  };
  for (const pxPerM of [8, 48]) {
    const { ctx, calls } = recorder(), person = (name: string, z: number): Map2dSceneActor => ({ x: 0, z, local: false, draw: () => { calls.push(name); } });
    drawMap2dSceneOverlay(ctx, { ...view, pxPerM, heightAt: groundHeight(layout) }, layout.props, layout, [person("behind", -3.2), person("on", 0)], [], 0);
    const drawn = calls.filter((call) => ["save", "clip", "restore", "drawImage", "behind", "on"].includes(call)).join(" ");
    // The rug, the shadows of both trees, then what stands there from north to south.
    assert.equal(drawn, "drawImage save clip drawImage restore drawImage save clip drawImage restore save clip behind restore on drawImage", `at ${pxPerM} px/m`);
  }
});

test("behind a hill the wall, the sign on it, the light of a lamp and people are cut off too", () => {
  const lamp = ART_MODELS[0]!;
  Object.assign(lamp, { light: { radiusM: 2, colour: 0xffd28a } });
  const layout: RoomLayout = {
    version: 1, dimensions: { width: 20, depth: 20 }, ground: { look: "grass" }, floors: [{ id: "hill", x: 0, z: 0, width: 8, depth: 6, look: "grass", rise: 1 }], doors: [],
    zones: [{ id: "room", name: "Library", kind: "meeting", x: 0, z: -2, width: 4, depth: 3, color: "#ffffff" }], walls: [{ id: "far", axis: "horizontal", x: 0, z: -3.5, length: 4, thickness: 0.2, height: 2.6 }],
    props: [{ id: "lamp", asset: lamp.asset, x: 0, z: -3.3, width: 1, depth: 0.2, rotation: 0, collision: false }],
  };
  const { ctx, calls } = recorder(), projection = { ...view, heightAt: groundHeight(layout) }, signs = placeMap2dRoomSigns({ save() {}, restore() {}, measureText: () => ({ width: 60 }) } as unknown as CanvasRenderingContext2D, projection, layout);
  drawMap2dSceneOverlay(ctx, projection, layout.props, layout, [{ x: 0, z: -3.1, local: false, draw: () => { calls.push("person"); } }], [], 0, undefined, signs);
  let depth = 0, clippedAt = 0;
  const drawn = calls.flatMap((call) => {
    if (call === "save") depth += 1; else if (call === "clip") clippedAt ||= depth; else if (call === "restore") { if (depth === clippedAt) clippedAt = 0; depth -= 1; }
    return ["drawImage", "fillText", "person"].includes(call) ? [{ call, cut: clippedAt > 0 }] : [];
  });
  assert.ok(throwsLight(layout.props[0]!));
  assert.deepEqual(drawn.filter(({ call }) => call !== "drawImage"), [{ call: "fillText", cut: true }, { call: "person", cut: true }]);
  assert.ok(drawn.length >= 6 && drawn.every(({ cut }) => cut), "also the shadow and the light of the lamp, the wall and the lamp");
});

test("a room sign is in front of the wall and of everything that hangs on it, and people are in front of them all", () => {
  const face = -3 + 0.1, hung = (id: string, offM: number): RoomLayoutProp => ({ id, asset: "vx-neon-sign-star-cyan", x: 0, z: face + offM, width: 3.6, depth: 0.5, rotation: 0, collision: false, elevation: 1.4 });
  // The village hangs things 4 cm in front of the wall. By hand they also get a little further away.
  for (const props of [[], [hung("window", 0.04)], [hung("window", 0.04), hung("picture", 0.2)]]) {
    const layout: RoomLayout = {
      version: 1, dimensions: { width: 20, depth: 20 }, ground: { look: "grass" }, floors: [], zones: [{ id: "room", name: "Library", kind: "meeting", x: 0, z: 0, width: 4, depth: 6, color: "#ffffff" }], doors: [], props,
      walls: [{ id: "far", axis: "horizontal", x: 0, z: -3, length: 4, thickness: 0.2, height: 2.6 }],
    };
    const { ctx, calls } = recorder(), signs = placeMap2dRoomSigns({ save() {}, restore() {}, measureText: () => ({ width: 60 }) } as unknown as CanvasRenderingContext2D, view, layout);
    const person: Map2dSceneActor = { x: 0, z: face + PLAYER_RADIUS_M, local: false, draw: () => { calls.push("person"); } };
    drawMap2dSceneOverlay(ctx, view, props, layout, [person], [person], 0, undefined, signs);
    const order = calls.filter((call) => ["drawImage", "fillText", "person"].includes(call)), pictures = order.filter((call) => call === "drawImage").length;
    assert.equal(pictures, 1 + props.length * 2, "the wall, and what hangs on it with its light");
    assert.deepEqual(order.slice(pictures), ["fillText", "person"]);
  }
});

test("a door stays open for somebody outside of the screen who is not drawn", () => {
  const layout: RoomLayout = {
    version: 1, props: [], zones: [], walls: [{ id: "far-wall", axis: "horizontal", x: 0, z: 0, length: 8, thickness: 0.2, height: 2.6 }], doors: [{ id: "far-door", wallId: "far-wall", offset: 0, width: 1.2 }],
  };
  const { ctx } = recorder(), person = { x: 0, z: 0.4, local: false }, elsewhere = { ...view, center: { x: 100, z: 0 } };
  let moving = true;
  for (let nowMs = 0; nowMs < 3000; nowMs += 100) moving = drawMap2dSceneOverlay(ctx, elsewhere, [], layout, [], [person], nowMs);
  assert.equal(moving, false, "the door stands still, wide open");
  assert.equal(drawMap2dSceneOverlay(ctx, elsewhere, [], layout, [], [], 3100), true, "and closes once the person has left");
});

test("what a hill hides of a thing is worked out once, not in every frame", () => {
  const layout: RoomLayout = {
    version: 1, dimensions: { width: 20, depth: 20 }, ground: { look: "grass" }, floors: [{ id: "hill", x: 0, z: 0, width: 8, depth: 6, look: "grass", rise: 1 }], zones: [], doors: [],
    walls: [{ id: "far", axis: "horizontal", x: 0, z: -4, length: 8, thickness: 0.2, height: 2.6 }], props: Array.from({ length: 20 }, (_, i) => ({ id: `tree-${i}`, asset: "vx-tree-round-green", x: i / 3 - 3, z: -3.6, width: 1, depth: 0.5, rotation: 0, collision: false })),
  };
  const heightAt = groundHeight(layout), { ctx } = recorder();
  let looks = 0;
  const frame = (props = layout.props) => { looks = 0; drawMap2dSceneOverlay(ctx, { ...view, heightAt: (x, z) => { looks += 1; return heightAt(x, z); } }, props, layout, [], [], 0); return looks; };
  frame();
  const known = frame(), unknown = frame(layout.props.map((prop) => ({ ...prop })));
  assert.ok(unknown - known >= layout.props.length, `${known} looks at the ground for things that it knows, ${unknown} for new ones`);
});
