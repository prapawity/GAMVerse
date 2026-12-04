import assert from "node:assert/strict";
import { test } from "node:test";
import type { Box } from "../../assets/boxModels/shipBoxModels";
import { groundFootprint, paintOrder, projectBoxFaces, quarterTurn, turnBoxes } from "./boxModelSprite";

const seat: Box = [0, 0.4, 0, 0.5, 0.1, 0.5, "#ff0000"];
const back: Box = [0, 0.5, 0.2, 0.5, 0.5, 0.1, "#00ff00"];

test("quarter turns snap a yaw to the nearest of four facings", () => {
  assert.deepEqual([0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.3].map(quarterTurn), [0, 1, 2, 3, 0]);
});

test("turning a box a quarter moves it like the 3D rotation.y and swaps its width and depth", () => {
  assert.deepEqual(turnBoxes([back], 1)[0], [0.2, 0.5, 0, 0.1, 0.5, 0.5, "#00ff00"]);
  assert.deepEqual(turnBoxes([back], 2)[0]!.slice(0, 3), [0, 0.5, -0.2]);
});

test("each box draws a top and a darker front face, nearer boxes last", () => {
  const faces = projectBoxFaces([back, seat]);
  assert.equal(faces.length, 4);
  assert.equal(faces[0]!.color.startsWith("rgb("), true, "front faces are shaded");
  assert.equal(faces[3]!.color, "#00ff00", "the backrest (nearer the viewer at +z) paints last");
  const seatTop = faces[1]!;
  assert.ok(seatTop.bottom < 0.25 && seatTop.top < seatTop.bottom, "the seat top lifts above its ground line");
});

test("the ground shadow covers the turned footprint", () => {
  assert.deepEqual(groundFootprint([seat, back]), { x: 0, z: 0, halfW: 0.25, halfD: 0.25 });
});

test("a bed's blanket paints over the base it lies on, even though the base reaches further forward", () => {
  const base: Box = [0, 0.06, 0, 1, 0.2, 2, "#eeeeee"];
  const blanket: Box = [0, 0.44, 0.37, 0.97, 0.05, 1.2, "#4a7fd0"];
  const headboard: Box = [0, 0, -0.95, 1, 0.9, 0.1, "#eeeeee"];
  const order = paintOrder([blanket, headboard, base]);
  assert.ok(order.indexOf(base) < order.indexOf(blanket));
  assert.ok(order.indexOf(base) < order.indexOf(headboard), "the taller headboard standing in the base paints after it");
});
