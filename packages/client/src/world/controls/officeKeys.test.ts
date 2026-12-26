import assert from "node:assert/strict";
import test from "node:test";
import type { WorldProps } from "../worldProps";
import { listenForOfficeKeys } from "./officeKeys";

test("2D and 3D share one E/G listener that ignores shortcuts and typing, and releases G on blur and unmount", () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, "HTMLElement");
  class Field {
    constructor(
      readonly tagName: string,
      readonly isContentEditable = false,
    ) {}
  }
  Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: Field });
  try {
    const listeners = new Map<string, (event: object) => void>();
    const target = {
      addEventListener(key: string, listener: (event: object) => void) {
        listeners.set(key, listener);
      },
      removeEventListener(key: string, listener: (event: object) => void) {
        if (listeners.get(key) === listener) listeners.delete(key);
      },
    } as unknown as Window;
    const events: unknown[] = [];
    const me = { vehicleId: "" };
    const props = {
      playersRef: { current: new Map([["self", me]]) },
      localSessionIdRef: { current: "self" },
      onGhostModeChange: (on: boolean) => events.push(on),
      onVehicleInteract: (id: string, prop?: string) => events.push([id, prop]),
    } as unknown as WorldProps;
    const remove = listenForOfficeKeys(
      target,
      () => props,
      () => ({ vehicleId: "vehicle-speedster", propId: "parked" }),
    );
    const key = (code: string, changes: object = {}) => listeners.get("keydown")?.({ code, preventDefault() {}, ...changes });
    for (const code of ["KeyG", "KeyE"]) {
      for (const changes of [
        { ctrlKey: true },
        { metaKey: true },
        { altKey: true },
        { repeat: true },
        ...["INPUT", "TEXTAREA", "SELECT"].map((tag) => ({ target: new Field(tag) })),
        { target: new Field("DIV", true) },
      ])
        key(code, changes);
      for (const mode of ["appPaused", "buildMode", "mapEditMode"] as const) {
        props[mode] = true;
        key(code);
        props[mode] = false;
      }
    }
    assert.deepEqual(events, []);
    key("KeyE");
    me.vehicleId = "vehicle-speedster";
    key("KeyE");
    key("KeyG");
    key("KeyG");
    listeners.get("keyup")?.({ code: "KeyG" });
    key("KeyG");
    listeners.get("blur")?.({});
    key("KeyG");
    remove();
    assert.deepEqual(events, [["vehicle-speedster", "parked"], ["", undefined], true, false, true, false, true, false]);
    assert.equal(listeners.size, 0);
  } finally {
    if (before) Object.defineProperty(globalThis, "HTMLElement", before);
    else Reflect.deleteProperty(globalThis, "HTMLElement");
  }
});
