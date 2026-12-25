import assert from "node:assert/strict";
import { test } from "node:test";
import { KENNEY_PET_IDS, petLook, standingPet } from "@gammyverse/shared";
import { boxModelFor, sculptedGrid } from "./boxModels/boxModels";
import { petLabel } from "./petNames";

test("every pet has a name of its own that says what it is", () => {
  const labels = KENNEY_PET_IDS.map(petLabel);
  assert.deepEqual(labels.filter((label, i) => labels.indexOf(label) !== i), []);
  for (const label of labels) assert.match(label, /^[A-Z](-?[a-z]+)( [a-z]+)*$/, label);
  assert.deepEqual(["gobkit-pet-dino-trex", "gobkit-pet-animalb-fugu"].map(petLabel), ["T-rex", "Pufferfish"]);
});

test("the picker card of every pet shows the pet itself", () => {
  for (const id of KENNEY_PET_IDS) {
    assert.equal(boxModelFor(id), id);
    assert.deepEqual(sculptedGrid(id), standingPet(petLook(id)), id);
  }
});
