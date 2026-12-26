import assert from "node:assert/strict";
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
  const kept = new Map<string, string>();
  storage({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } });
  rememberMapView("2d", "choice");
  rememberMapView("3d", "editor");
  assert.equal(openingMapView(), "2d");
  rememberMapView("3d", "choice");
  for (const reason of ["opening", "editor", "locate", "unavailable"] as const) {
    rememberMapView("2d", reason);
    assert.equal(openingMapView(), "3d", reason);
  }
});
