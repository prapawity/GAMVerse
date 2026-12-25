import assert from "node:assert/strict";
import { test } from "node:test";
import { assembled } from "../../figures/figure.js";
import { moved, type Vec3 } from "../../figures/placement.js";
import { characterLook } from "../characterLooks.js";
import { personParts, personShows, personSprite, personSpriteParts, placePerson } from "../personFigure.js";
import { pictureOf, poseOf } from "../personMoment.js";
import { POSE_CLIPS, type PoseClip } from "../personPoses.js";

const LOOK = characterLook("character-female-a"), PARTS = personSpriteParts(LOOK), FRONT = personParts(LOOK, "front");
/** Points that are far from their joints, where a jump would be seen first. */
const TIPS = [["head", [0, 38, 0]], ["foreL", [-8.5, 11, 0]], ["foreR", [8.5, 11, 0]], ["shinL", [-3, 0, 0]], ["shinR", [3, 0, 0]]] as const satisfies readonly (readonly [string, Vec3])[];
const tips = (clip: PoseClip, at: number) => { const places = placePerson(clip.sample(at)); return TIPS.map(([joint, point]) => moved(places[joint], point)); };
const lowest = (clip: PoseClip, at: number) => { const pose = clip.sample(at); return -assembled(FRONT.filter((part) => personShows(part, pose)), placePerson(pose, true)).y; };

test("no clip jumps, neither on its way nor when it starts again", () => {
  // Half a cube is less than half a pixel of the map; any real jump is larger, however short the step.
  const STEPS = 960, JUMP_CUBES = 0.5;
  for (const clip of POSE_CLIPS) {
    let before = tips(clip, 0);
    for (let i = 1; i <= STEPS; i += 1) {
      const now = i < STEPS ? tips(clip, i / STEPS) : clip.loop ? tips(clip, 0) : before;
      now.forEach((point, k) => { const way = Math.hypot(...point.map((v, axis) => v - before[k]![axis]!)); assert.ok(way < JUMP_CUBES, `${clip.id} at ${(i / STEPS).toFixed(3)}: ${TIPS[k]![0]} moves ${way.toFixed(2)} cubes`); });
      before = now;
    }
  }
});

test("feet stay on the floor, except in clips that hop", () => {
  const HOPS = ["cheer", "surprised"], SAMPLES = 32, ROUNDING = 1;
  for (const clip of POSE_CLIPS.filter(({ id }) => !["sit", "type", "sleep"].includes(id))) {
    const heights = Array.from({ length: SAMPLES }, (_, i) => lowest(clip, i / SAMPLES));
    assert.ok(Math.min(...heights) >= -ROUNDING, `${clip.id} sinks to ${Math.min(...heights)}`);
    if (HOPS.includes(clip.id)) assert.ok(Math.min(...heights) <= 0, `${clip.id} comes down again`);
    else assert.ok(Math.max(...heights) <= ROUNDING, `${clip.id} floats at ${Math.max(...heights)}`);
  }
});

test("the few pictures on the 2D map really show the movement", () => {
  for (const clip of POSE_CLIPS) {
    const moments = new Map(Array.from({ length: 100 }, (_, i) => pictureOf({ clip, at: (i + 0.5) / 100 })).map(({ id, moment }) => [id, moment]));
    const pictures = Array.from(moments.values(), (moment) => Array.from(personSprite(PARTS, poseOf(moment), 0).pixels).join());
    assert.ok(new Set(pictures).size > 1, `${clip.id} stands still in its ${pictures.length} pictures`);
  }
});

test("a clip that moves an arm also says how its forearm is bent", () => {
  for (const clip of POSE_CLIPS) for (const at of [0, 0.25, 0.5, 0.75]) {
    const pose = clip.sample(at);
    for (const hand of ["L", "R"] as const) if (pose[`arm${hand}`] && clip.upper) assert.ok(pose[`fore${hand}`], `${clip.id}: a forearm left to the clip below would bend the arm in another way`);
    if (clip.upper) assert.deepEqual((["L", "R"] as const).filter((hand) => pose[`arm${hand}`]), clip.arms, `${clip.id} uses the same arms all the time`);
  }
});
