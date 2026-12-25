import assert from "node:assert/strict";
import { test } from "node:test";
import { ROOM_PROP_CATALOG, type RoomLayoutProp } from "../index.js";
import { hasComputerScreen, isComputerSeat } from "./computerSeat.js";

const CHAIR = ROOM_PROP_CATALOG.find((item) => item.asset.startsWith("gv-chair-mesh"))!, DESK = ROOM_PROP_CATALOG.find((item) => item.asset.startsWith("gv-desk-dressed-1"))!;
const place = (id: string, item: typeof CHAIR, x: number, z: number, quarters: number): RoomLayoutProp => ({ id, asset: item.asset, x, z, rotation: quarters * Math.PI / 2, width: item.width, depth: item.depth, collision: false });

test("only somebody who looks at a screen works at the computer", () => {
  for (let quarters = 0; quarters < 4; quarters += 1) {
    const turn = quarters * Math.PI / 2, desk = place("desk", DESK, Math.sin(turn), Math.cos(turn), quarters + 2);
    const at = (facing: number) => isComputerSeat("chair::seat:0", [place("chair", CHAIR, 0, 0, facing + 2), desk]);
    assert.equal(at(quarters), true, `facing the desk, turned ${quarters}`);
    for (const other of [1, 2, 3]) assert.equal(at(quarters + other), false, `turned away by ${other}`);
  }
  assert.equal(isComputerSeat("chair::seat:0", [place("chair", CHAIR, 0, 0, 2), place("desk", DESK, 0, 2.2, 2)]), false, "too far away");
  assert.equal(isComputerSeat("chair::seat:0", [place("chair", CHAIR, 0, 0, 2)]), false, "no desk");
  assert.equal(isComputerSeat("gone::seat:0", [place("desk", DESK, 0, 1, 2)]), false, "no chair");
});

test("moving the desk away ends the work", () => {
  const chair = place("chair", CHAIR, 0, 0, 2);
  assert.equal(isComputerSeat("chair", [chair, place("desk", DESK, 0, 1, 2)]), true);
  assert.equal(isComputerSeat("chair", [chair, place("desk", DESK, 3, 1, 2)]), false);
});

test("the library has desks with and without a screen", () => {
  const desks = ROOM_PROP_CATALOG.filter((item) => /^(gv|vx)-(desk|gadget-laptop|monitor|laptop|computer)-/.test(item.asset)), screens = desks.filter((item) => hasComputerScreen(item.asset));
  for (const start of ["vx-desk-computer-", "vx-desk-dual-", "vx-gadget-laptop-", "gv-desk-dressed-", "gv-desk-coder-", "gv-desk-corner-dressed-", "gv-monitor-", "gv-laptop-"]) assert.ok(screens.some((item) => item.asset.startsWith(start)), start);
  for (const start of ["vx-desk-writing-", "gv-desk-writing-", "gv-desk-artist-", "gv-desk-divider-"]) assert.ok(desks.some((item) => item.asset.startsWith(start)) && !screens.some((item) => item.asset.startsWith(start)), start);
});
