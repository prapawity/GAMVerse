import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_PET_IDS } from "@gammyverse/shared";
import { petBoxes } from "./petSpecs";
import { buildVoxelPet } from "./voxelAvatars";

test("every pet builds with idle and walk clips", () => {
  for (const id of KENNEY_PET_IDS) {
    const { animations } = buildVoxelPet(id);
    const names = animations.map((clip) => clip.name.toLowerCase());
    assert.ok(names.includes("idle") && names.includes("walk"), id);
  }
});

test("wild and unusual pets have distinct silhouettes and retain their motion clips", () => {
  const ids = ["animal-dog", "animal-cat", "animal-fox", "animal-elephant", "animal-giraffe", "animal-lion", "animal-deer", "animal-bunny", "animal-tiger", "gobkit-pet-animal-shark", "gobkit-pet-animal-jellyfish"];
  const geometry = (id: string) => JSON.stringify(petBoxes(id).map(box => box.slice(0, 6)));
  assert.equal(new Set(ids.map(geometry)).size, ids.length);
  const height = (id: string) => Math.max(...petBoxes(id).map(box => box[1] + box[4] / 2));
  assert.ok(height("animal-giraffe") > height("animal-dog"));
  for (const id of ids) assert.ok(buildVoxelPet(id).animations.some(clip => clip.name === "Walk"), id);
});
