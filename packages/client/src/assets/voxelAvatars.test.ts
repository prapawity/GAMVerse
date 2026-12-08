import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { KENNEY_CHARACTER_IDS, KENNEY_PET_IDS } from "@gammyverse/shared";
import { buildVoxelCharacter, buildVoxelPet, characterBoxes, characterOutfit } from "./voxelAvatars";
import { pickCharacterClips } from "../world/characterClips";

test("every preset character is a rigged 1.5 m voxel person that idles, walks, runs and sits", () => {
  for (const id of KENNEY_CHARACTER_IDS) {
    const { scene, animations } = buildVoxelCharacter(id);
    const clips = pickCharacterClips(animations);
    assert.ok(clips.idle && clips.walk && clips.run && clips.sit, id);
    const mesh = scene.getObjectByName("voxel-avatar") as THREE.SkinnedMesh;
    assert.ok(mesh?.isSkinnedMesh, id);
    const height = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute).max.y;
    assert.ok(height > 1.35 && height < 1.8, `${id} is ${height} m`);
  }
});

test("walking swings the legs: the Walk clip animates both leg bones", () => {
  const { animations } = buildVoxelCharacter("character-female-a");
  const walk = animations.find((clip) => clip.name === "Walk")!;
  assert.ok(walk.tracks.some((track) => track.name === "legL.quaternion") && walk.tracks.some((track) => track.name === "legR.quaternion"));
});

test("presets look different from each other and stay stable per id", () => {
  assert.deepEqual(characterOutfit("character-male-a"), characterOutfit("character-male-a"));
  const looks = new Set(KENNEY_CHARACTER_IDS.map((id) => JSON.stringify(characterBoxes(id))));
  assert.ok(looks.size > KENNEY_CHARACTER_IDS.length * 0.8);
});

test("every pet builds with idle and walk clips", () => {
  for (const id of KENNEY_PET_IDS) {
    const { animations } = buildVoxelPet(id);
    const names = animations.map((clip) => clip.name.toLowerCase());
    assert.ok(names.includes("idle") && names.includes("walk"), id);
  }
});

test("each hero has its own signature move as its Dance clip, with effects hidden outside it", async () => {
  const { HEROES, FX_HIDDEN_SCALE } = await import("./heroAvatars");
  const ids = Object.keys(HEROES);
  assert.equal(ids.length, 6);
  for (const id of ids) {
    assert.ok((KENNEY_CHARACTER_IDS as readonly string[]).includes(id), id);
    const { scene, animations } = buildVoxelCharacter(id);
    const clips = pickCharacterClips(animations);
    assert.ok(clips.dance, `${id} dances`);
    const fx = scene.getObjectByName("fx1")!;
    assert.ok(fx && fx.scale.x === FX_HIDDEN_SCALE, `${id} effect starts hidden`);
    assert.ok(clips.dance!.tracks.some((t) => t.name === "fx1.scale" && Math.max(...t.values) >= 1), `${id} move shows its effect`);
    for (const clip of [clips.idle!, clips.walk!, clips.sit!]) {
      const hide = clip.tracks.find((t) => t.name === "fx1.scale")!;
      assert.ok(hide && Math.max(...hide.values) < FX_HIDDEN_SCALE * 2, `${id} ${clip.name} keeps the effect hidden`);
    }
    assert.ok(!characterBoxes(id).some(([, , , , , , colour]) => colour === "#8fe9ff"), "picker cards leave effects out");
  }
  assert.equal(new Set(ids.map((id) => HEROES[id]!.move)).size, ids.length, "every hero has a different move");
});
