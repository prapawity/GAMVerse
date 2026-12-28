import test from "node:test";
import assert from "node:assert/strict";
import { doublePressTravel } from "./doublePressTravel";

test("a pair of nearby matching presses issues exactly one route", () => {
  const gate = doublePressTravel();
  const mouse = { clientX: 1, clientY: 2, pointerType: "mouse" };
  assert.equal(gate.accept(mouse, 0), false);
  assert.equal(gate.accept(mouse, 501), false);
  assert.equal(gate.accept({ ...mouse, clientX: 51 }, 550), false);
  assert.equal(gate.accept(mouse, 600), false);
  assert.equal(gate.accept(mouse, 650), true);
  assert.equal(gate.accept(mouse, 700), false);
  gate.reset();
  assert.equal(gate.accept(mouse, 750), false);
  assert.equal(gate.accept({ ...mouse, pointerType: "touch" }, 800), false);
  assert.equal(gate.accept({ ...mouse, clientX: 14, pointerType: "touch" }, 900), true);
});

test("travel uses the input timestamps even when frame processing is delayed", () => {
  const gate = doublePressTravel();
  const press = (timeStamp: number) => gate.accept({ clientX: 12, clientY: 10, pointerType: "mouse", timeStamp });
  assert.equal(press(20), false);
  assert.equal(press(820), false);
  assert.equal(press(1280), true);
  assert.equal(press(1350), false);
});
