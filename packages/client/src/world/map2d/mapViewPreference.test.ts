import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import { cameraReducer, createCameraState } from "../camera/cameraState";
import { openingMapView, rememberMapView } from "./mapViewPreference";

const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const storage = (value: unknown) => Object.defineProperty(globalThis, "localStorage", { configurable: true, value });
afterEach(() => { if (before) Object.defineProperty(globalThis, "localStorage", before); else Reflect.deleteProperty(globalThis, "localStorage"); });

test("an office opens on the 2D map, and in 3D for whoever chose that the last time", () => {
  const kept = new Map<string, string>();
  storage({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } });
  assert.equal(openingMapView(), "2d");
  rememberMapView("3d");
  assert.equal(openingMapView(), "3d");
  rememberMapView("2d");
  assert.equal(openingMapView(), "2d");
});

test("a browser that keeps nothing opens the 2D map", () => {
  const refuse = () => { throw new Error("denied"); };
  storage({ getItem: refuse, setItem: refuse });
  assert.doesNotThrow(() => rememberMapView("3d"));
  assert.equal(openingMapView(), "2d");
});

test("the camera starts in the opening view and stays there when the own person arrives", () => {
  assert.equal(cameraReducer(createCameraState(true, true, "2d"), { type: "avatar-ready" }).mode, "map2d");
  assert.equal(cameraReducer(createCameraState(true, true, "3d"), { type: "avatar-ready" }).mode, "tpp");
});

test("only the switch itself is remembered, not a view that the map editor, a search or a fault needs for a while", () => {
  // The calls live inside a component that cannot run here, so this reads them.
  const source = readFileSync(new URL("../WorldCanvas.tsx", import.meta.url), "utf8");
  const calls = [...source.matchAll(/setMap2dView\(([^;]*)\);/g)].map(([, given]) => given!);
  assert.deepEqual(calls.filter((given) => !given.endsWith("false)") && !given.endsWith("false")), ['cameraStateRef.current.mode === "map2d" ? "3d" : "2d"', '"3d"', "view"], "the key and the two choices of the person in the menu");
  assert.equal(calls.length, 6);
});
