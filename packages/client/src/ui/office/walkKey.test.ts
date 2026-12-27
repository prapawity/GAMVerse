import assert from "node:assert/strict";
import test from "node:test";
import { walkKey } from "./walkKey";

test("hiding the pad sends a stop immediately and repeats no release", () => {
  const keys = new Set<string>(), sent: string[][] = [];
  const up = walkKey(keys, "KeyW", () => sent.push([...keys]));
  up.press();
  up.press();
  up.release();
  up.release();
  assert.deepEqual(sent, [["KeyW"], []]);
});

test("two held arrows release independently and an untouched key still belongs to the keyboard", () => {
  const keys = new Set(["KeyW"]), sent: string[][] = [];
  const arrow = (code: string) => walkKey(keys, code, () => sent.push([...keys]));
  const up = arrow("KeyW"), sideways = arrow("KeyA"), turn = arrow("ArrowRight");
  up.press();
  sideways.press();
  turn.press();
  up.release();
  sideways.release();
  turn.release();
  assert.deepEqual(sent, [["KeyW", "KeyA"], ["KeyW", "KeyA", "ArrowRight"], ["KeyW", "ArrowRight"], ["KeyW"]]);
});
