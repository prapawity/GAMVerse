import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { groundHeight, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import type { Map2dProjection } from "./map2dProjection";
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
