import assert from "node:assert/strict";
import { test } from "node:test";
import { KENNEY_CHARACTER_IDS } from "../index.js";
import { characterLook } from "../people/characterLooks.js";
import { personParts, personSprite, personSpriteParts } from "../people/personFigure.js";
import { POSE_CLIPS } from "../people/personPoses.js";
import type { PersonPose } from "../people/personPose.js";
import type { Facing } from "./figure.js";

/** An office of 100 people may keep 100 different characters in memory. */
const MAX_KB_PER_CHARACTER = 200;

test("the parts of a person take little memory, and the pictures are the same as from the whole parts", () => {
  const poses: PersonPose[] = [{ eyes: "closed", mouth: true }, ...POSE_CLIPS.map((clip) => clip.sample(0.2))];
  for (const id of KENNEY_CHARACTER_IDS.slice(0, 6)) {
    const look = characterLook(id), small = personSpriteParts(look), whole = { front: personParts(look, "front"), side: personParts(look, "side") };
    const kb = [...small.front, ...small.side].reduce((sum, { grid }) => sum + grid.cells.byteLength, 0) / 1024;
    assert.ok(kb < MAX_KB_PER_CHARACTER, `${id}: ${kb.toFixed(0)} KB`);
    for (const pose of poses) for (const facing of [0, 1, 2, 3] as Facing[]) assert.deepEqual(personSprite(small, pose, facing), personSprite(whole, pose, facing), `${id} from side ${facing}`);
  }
});
