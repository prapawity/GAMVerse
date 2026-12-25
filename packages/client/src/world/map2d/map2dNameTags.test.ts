import assert from "node:assert/strict";
import test from "node:test";
import { ART_VOXELS_PER_M, HAND_THINGS, heldPart, paintedTopPx, personMoment, personSprite, personSpriteParts, characterLook, poseOf, type Facing, type HandThingId } from "@gammyverse/shared";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { placeMap2dNameTags } from "./map2dNameTags";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const PX_PER_M = 64, LETTER_PX = 9, NOBODY: ReadonlySet<string> = new Set();
const canvas = { save() {}, restore() {}, font: "", measureText: (text: string) => ({ width: text.length * LETTER_PX }) } as unknown as CanvasRenderingContext2D;
const projection: Map2dProjection = { widthPx: 1200, heightPx: 900, pxPerM: PX_PER_M, center: { x: 0, z: 0 }, dpr: 1 };
/** Lower edge of the name above the feet, in pixels of the screen. */
function nameAboveFeet(thing: HandThingId | undefined, facing: Facing): number {
  const player: Map2dPlayer = { x: 0, z: 0, rotation: facing * Math.PI / 2, displayName: "Alice", username: "alice", ...(thing && { thing }) };
  const [tag] = placeMap2dNameTags(canvas, projection, new Map([["alice", player]]), null, NOBODY, NOBODY);
  assert.ok(tag, "a single name always finds a place");
  return worldToScreen(projection, player).y - tag.topPx - tag.heightPx;
}

test("a name never covers what somebody holds: signs, flags, balloons, an open umbrella", () => {
  const parts = personSpriteParts(characterLook("character-female-a")), wrong: string[] = [];
  for (const { id } of HAND_THINGS) for (const facing of [0, 1, 2, 3] as const) {
    const pose = poseOf(personMoment({ motion: "stand", thing: id }, 0)), top = paintedTopPx(personSprite(parts, pose, facing, heldPart(id))) / ART_VOXELS_PER_M * PX_PER_M, name = nameAboveFeet(id, facing);
    if (name < top) wrong.push(`${id}, facing ${facing}: the name begins ${name} pixels up, the picture ends at ${top}`);
  }
  assert.deepEqual(wrong, []);
});

test("names stay close to people who hold nothing, or something small", () => {
  for (const facing of [0, 1, 2, 3] as const) assert.equal(nameAboveFeet("coffee", facing), nameAboveFeet(undefined, facing), "a name does not jump when somebody with a cup turns around");
  assert.ok(nameAboveFeet("umbrella-open", 0) > nameAboveFeet(undefined, 0));
});

test("names on the map have the sign of a free person and are drawn half as large again at 150 %", () => {
  const players = new Map([["alice", { x: 0, z: 0, rotation: 0, displayName: "Alice", username: "alice", status: "available" } as Map2dPlayer]]), at = (scale: number) => placeMap2dNameTags(canvas, projection, players, null, NOBODY, NOBODY, [], scale)[0];
  assert.equal(at(1).badge?.icon, "✓");
  assert.equal(at(1.5).heightPx - at(1).heightPx, 8);
  assert.equal(at(1).widthPx, 5 * LETTER_PX + 18 + 22); assert.equal(at(1.5).widthPx, 5 * LETTER_PX + 18 + 30, "the sign grows with them");
});
