import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { ART_MODELS, lightPoolOf, roomPropSeatAnchors, type RoomLayoutProp } from "@gammyverse/shared";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import { drawMap2dSceneOverlay } from "./map2dSceneOverlay";

type Canvas = { width: number; height: number; getContext(): unknown };
const realDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
beforeEach(() => Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: (): Canvas => ({ width: 0, height: 0, getContext: () => ({ createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} }) }) } }));
afterEach(() => { if (realDocument) Object.defineProperty(globalThis, "document", realDocument); else Reflect.deleteProperty(globalThis, "document"); });

const view = { center: { x: 0, z: 0 }, pxPerM: 48, widthPx: 960, heightPx: 720, dpr: 1 };
const prop = (id: string, asset: string, x: number, rotation = 0): RoomLayoutProp => ({ id, asset, x, z: 0, width: 0.6, depth: 0.6, rotation, collision: true });
/** What is drawn, in this order: pictures by their size, people by name. */
function drawn(props: readonly RoomLayoutProp[], people: { name: string; x: number; z: number; elevation?: number; seatPropId?: string }[]): string[] {
  const order: string[] = [], ctx = new Proxy({} as CanvasRenderingContext2D, { get: (_target, method) => (canvas: Canvas) => { if (method === "drawImage") order.push(`${canvas.width}x${canvas.height}`); }, set: () => true });
  drawMap2dSceneOverlay(ctx, view, props, null, people.map(({ name, ...person }): Map2dSceneActor => ({ ...person, local: false, draw: () => { order.push(name); } })), [], 0);
  return order;
}

test("a lamp lights the floor under everybody, after the shadows", () => {
  const lamp = ART_MODELS[0]!;
  Object.assign(lamp, { light: { radiusM: 2, colour: 0xffd28a } });
  const pool = lightPoolOf(lamp)!, order = drawn([prop("lamp", lamp.asset, 0)], [{ name: "Ann", x: 1, z: -1 }]);
  assert.deepEqual([order.indexOf(`${pool.width}x${pool.height}`), order.indexOf("Ann")], [1, 2], order.join(" "));
});

test("the front of a chair covers whoever sits on it, and only then", () => {
  // Seen from behind, the back of the chair is in front of the person.
  const chair = prop("chair", "vx-armchair-teal", 0, Math.PI), [seat] = roomPropSeatAnchors(chair, undefined);
  const free = drawn([chair], [{ name: "Ann", x: 0, z: -1 }]), taken = drawn([chair], [{ name: "Ann", x: seat!.x, z: seat!.z, elevation: 0.45, seatPropId: "chair" }]);
  assert.equal(free.filter((what) => what !== "Ann").length + 1, taken.filter((what) => what !== "Ann").length, "one more picture");
  assert.equal(taken.indexOf("Ann"), taken.length - 2, taken.join(" "));
});

test("a mounted creature draws once behind its elevated rider without a seat-front overlay", () => {
  const mount = { ...prop("raptor", "mount-raptor", 0), width: .85, depth: 2.2 };
  const taken = drawn([mount], [{ name: "Rider", x: 0, z: 0, elevation: .59, seatPropId: mount.id }]);
  assert.equal(taken.at(-1), "Rider", taken.join(" "));
  const free = drawn([mount], []);
  assert.equal(taken.length, free.length + 1, "mount rendered once, rider adds one draw");
});
