import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { ART_VOXELS_PER_M, assembled, buildPet, KENNEY_PET_IDS, petLook, petPoseOf, petShows, placePet, type PetClipId } from "@gammyverse/shared";
import { PetAnimator } from "../../assets/figures/petAnimator";
import { buildPetRig, loadPetModel } from "../../assets/figures/petRig";
import type { PetOwner } from "./petCompanion";
import { Pets3d, type PetFrame } from "./pets3d";

const OWNER: PetOwner = { x: 4, z: -2, rotation: 0, resting: false, dancing: false };
const FRAME: PetFrame = { deltaS: 1 / 60, heightAt: () => 0.5, motion: true, idle: true, atOnce: false };
const meshOf = (scene: THREE.Object3D) => { let mesh: THREE.SkinnedMesh | undefined; scene.traverse((node) => { if (node instanceof THREE.SkinnedMesh) mesh = node; }); return mesh!; };
/** The box around the pet as it stands now, hidden parts left out. */
function reach(scene: THREE.Object3D): THREE.Box3 {
  scene.updateMatrixWorld(true);
  const mesh = meshOf(scene), box = new THREE.Box3(), point = new THREE.Vector3(), skin = mesh.geometry.attributes.skinIndex!;
  mesh.skeleton.update();
  for (let i = 0; i < mesh.geometry.attributes.position!.count; i += 1) if (mesh.skeleton.bones[skin.getX(i)]!.scale.x > 0.5) box.expandByPoint(mesh.getVertexPosition(i, point));
  return box;
}
const settled = async () => { await new Promise((resolve) => setTimeout(resolve, 0)); };

test("every pet is one mesh that the shared poses can move, and it always stays inside its sphere", () => {
  for (const id of KENNEY_PET_IDS) {
    const scene = buildPetRig(id), animator = new PetAnimator(scene), { center, radius } = meshOf(scene).boundingSphere!;
    let meshes = 0; scene.traverse((node) => { if (node instanceof THREE.Mesh) meshes += 1; });
    assert.equal(meshes, 1, `${id} is drawn in one go`);
    for (const [clip, seconds] of [["stand", 0], ["run", 0], ["happy", 0.4]] as [PetClipId, number][]) {
      animator.update({ clip, stride: 0.3 }, seconds || 1);
      const box = reach(scene), far = Math.max(...[box.min.x, box.max.x].flatMap((x) => [box.min.y, box.max.y].flatMap((y) => [box.min.z, box.max.z].map((z) => center.distanceTo(new THREE.Vector3(x, y, z))))));
      assert.ok(far < radius + 0.12, `${id}: ${clip} reaches ${far.toFixed(2)} m`);
    }
  }
});

test("the 3D pet takes the same pose as the small picture", () => {
  for (const id of ["animal-cat", "animal-chick", "animal-bee", "gobkit-pet-dino-trex", "animal-caterpillar"]) {
    const scene = buildPetRig(id), animator = new PetAnimator(scene), figure = buildPet(petLook(id), "round");
    animator.update({ clip: "walk", stride: 0.25 }, 1, false);
    const pose = petPoseOf(figure, "walk", 0.25), { grid, y } = assembled<string>(figure.parts.filter((part) => petShows(part, pose)), placePet(figure, pose)), box = reach(scene);
    assert.ok(Math.abs(box.max.y - (grid.ny - y) / ART_VOXELS_PER_M) < 0.08 && Math.abs(box.min.y + y / ART_VOXELS_PER_M) < 0.08, id);
  }
});

test("a new clip flows in instead of jumping, and a pet held still does not breathe", () => {
  const scene = buildPetRig("animal-cat"), animator = new PetAnimator(scene), body = scene.getObjectByName("body")!;
  animator.update({ clip: "stand", stride: 0 }, 0.016, false);
  const standing = body.quaternion.clone();
  animator.update({ clip: "stand", stride: 0 }, 1, false);
  assert.ok(body.quaternion.angleTo(standing) < 1e-9);
  animator.update({ clip: "sit", stride: 0 }, 0.016, false);
  const soon = body.quaternion.angleTo(standing);
  for (let i = 0; i < 20; i += 1) animator.update({ clip: "sit", stride: 0 }, 0.016, false);
  assert.ok(soon > 0 && soon < body.quaternion.angleTo(standing) / 4);
});

test("a pet appears beside its owner on the ground, changes with the choice and leaves with its owner", async () => {
  const scene = new THREE.Scene(), pets = new Pets3d(scene, async (id) => buildPetRig(id));
  pets.update("a", "animal-cat", OWNER, FRAME);
  await settled();
  pets.update("a", "animal-cat", OWNER, FRAME);
  assert.equal(scene.children.length, 1);
  const { x, y, z } = scene.children[0]!.position;
  assert.ok(Math.abs(Math.hypot(x - OWNER.x, z - OWNER.z) - 1.3) < 1e-6 && y === 0.5);
  assert.equal(meshOf(scene).name, "pet:animal-cat");
  pets.update("a", "animal-dog", OWNER, FRAME);
  await settled();
  assert.equal(meshOf(scene).name, "pet:animal-dog");
  pets.keepOnly(new Map());
  assert.equal(scene.children.length, 0);
});

test("a pet whose owner left while it was being built never appears", async () => {
  const scene = new THREE.Scene(), pets = new Pets3d(scene, async (id) => buildPetRig(id));
  pets.update("a", "animal-cat", OWNER, FRAME);
  pets.dispose();
  await settled();
  assert.equal(scene.children.length, 0);
});

test("copies share the mesh and give back only their own bones", async () => {
  const template = buildPetRig("animal-cat"), scene = new THREE.Scene(), pets = new Pets3d(scene, async () => template);
  let released = 0;
  meshOf(template).geometry.addEventListener("dispose", () => { released += 1; });
  pets.update("a", "animal-cat", OWNER, FRAME);
  pets.update("b", "animal-cat", OWNER, FRAME);
  await settled();
  const [one, two] = scene.children.map(meshOf) as [THREE.SkinnedMesh, THREE.SkinnedMesh];
  assert.equal(one.geometry, two.geometry);
  assert.notEqual(one.skeleton, two.skeleton);
  one.skeleton.computeBoneTexture();
  let bones = 0;
  one.skeleton.boneTexture!.addEventListener("dispose", () => { bones += 1; });
  pets.dispose();
  assert.deepEqual([bones, released], [1, 0]);
});

test("a pet that could not be built is tried again, and a built one is kept", async () => {
  await assert.rejects(loadPetModel("animal-cow", () => { throw new Error("no memory"); }), /no memory/);
  const cow = await loadPetModel("animal-cow");
  assert.equal(meshOf(cow).name, "pet:animal-cow");
  assert.equal(await loadPetModel("animal-cow", () => { throw new Error("built twice"); }), cow);
});
