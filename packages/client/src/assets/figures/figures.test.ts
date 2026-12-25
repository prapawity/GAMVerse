import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { ART_VOXELS_PER_M, assembled, characterLook, HAND_THINGS, KENNEY_CHARACTER_IDS, PALM, PERSON_JOINTS, PERSON_SKELETON, personParts, personShows, placePerson, poseClip, type PersonActivity } from "@gammyverse/shared";
import { fitCharacterModel } from "../../world/characterModelFit";
import { heroFor } from "../heroAvatars";
import { sculptedGrid } from "../boxModels/boxModels";
import { HIDDEN_SCALE } from "./figureRig";
import { isPersonFigure, PersonAnimator } from "./personAnimator";
import { buildPresetCharacter, SIGNATURE_CLIP } from "./presetCharacter";

const PLAIN = "character-female-a", HERO = KENNEY_CHARACTER_IDS.find((id) => heroFor(id))!;
const meshOf = (scene: THREE.Object3D) => { let mesh: THREE.SkinnedMesh | undefined; scene.traverse((node) => { if ((node as THREE.SkinnedMesh).isSkinnedMesh) mesh = node as THREE.SkinnedMesh; }); return mesh!; };
/** The box around the figure as it stands now, hidden parts left out. */
function reach(scene: THREE.Object3D): THREE.Box3 {
  scene.updateMatrixWorld(true);
  const mesh = meshOf(scene), box = new THREE.Box3(), point = new THREE.Vector3(), skin = mesh.geometry.attributes.skinIndex!;
  mesh.skeleton.update();
  for (let i = 0; i < mesh.geometry.attributes.position!.count; i += 1) {
    if (mesh.skeleton.bones[skin.getX(i)]!.scale.x < 0.5) continue;
    box.expandByPoint(mesh.getVertexPosition(i, point));
  }
  return box;
}
const settle = (animator: PersonAnimator, activity: PersonActivity, seconds = 0.4) => { for (let t = 0; t < seconds; t += 0.05) animator.update(activity, 0.05); };

test("every ready-made character is one mesh of believable size that the shared poses can move", () => {
  for (const id of KENNEY_CHARACTER_IDS) {
    const { scene } = buildPresetCharacter(id);
    assert.ok(isPersonFigure(scene), id);
    let meshes = 0; scene.traverse((node) => { if ((node as THREE.Mesh).isMesh) meshes += 1; });
    assert.equal(meshes, 1, `${id} is drawn in one go`);
    const box = reach(scene), height = box.max.y - box.min.y;
    assert.ok(height > 1.2 && height < 2.1, `${id} is ${height.toFixed(2)} m tall`);
    assert.ok(Math.abs(box.min.y) < 0.05, `${id} stands on the floor`);
  }
});

test("a person keeps its real size in the world", () => {
  const { scene } = buildPresetCharacter(PLAIN), before = reach(scene).max.y;
  fitCharacterModel(scene);
  assert.ok(Math.abs(reach(scene).max.y - before) < 0.01);
});

test("the 3D figure takes the same pose as the 2D picture", () => {
  const { scene } = buildPresetCharacter(PLAIN), animator = new PersonAnimator(scene), look = characterLook(PLAIN);
  for (const [activity, clip, at] of [[{ motion: "walk", stride: 0.25 }, "walk", 0.25], [{ motion: "sit" }, "sit", 0]] as const) {
    settle(animator, activity);
    const pose = poseClip(clip)!.sample(at), flat = assembled(personParts(look, "round").filter((part) => personShows(part, pose)), placePerson(pose)), box = reach(scene);
    const bottom = -flat.y / ART_VOXELS_PER_M, top = (flat.grid.ny - flat.y) / ART_VOXELS_PER_M;
    assert.ok(Math.abs(box.min.y - bottom) < 0.08 && Math.abs(box.max.y - top) < 0.08, `${clip}: ${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)} m, picture ${bottom.toFixed(2)}..${top.toFixed(2)} m`);
  }
});

test("a new pose flows in instead of jumping, and always arrives", () => {
  const { scene } = buildPresetCharacter(PLAIN), animator = new PersonAnimator(scene), arm = scene.getObjectByName("armR")!;
  animator.update({ motion: "stand" }, 0.016, false);
  const down = arm.quaternion.clone();
  animator.update({ motion: "stand", handRaised: true }, 0.016, false);
  const soon = arm.quaternion.angleTo(down);
  for (let i = 0; i < 20; i += 1) animator.update({ motion: "stand", handRaised: true }, 0.016, false);
  const there = arm.quaternion.angleTo(down);
  assert.ok(there > 1.5, "the arm is up");
  assert.ok(soon > 0 && soon < there / 4, "after one frame it has only begun");
});

test("held still, nobody breathes", () => {
  const { scene } = buildPresetCharacter(PLAIN), animator = new PersonAnimator(scene), state = () => PERSON_JOINTS.flatMap((name) => { const bone = scene.getObjectByName(name)!; return [...bone.position.toArray(), ...bone.quaternion.toArray()]; });
  animator.update({ motion: "stand" }, 1, false);
  const before = state();
  animator.update({ motion: "stand" }, 1, false);
  assert.deepEqual(state(), before);
  animator.update({ motion: "stand" }, 1, true);
  assert.notDeepEqual(state(), before);
});

test("the hand carries what is held through every pose", () => {
  const { scene } = buildPresetCharacter(PLAIN), animator = new PersonAnimator(scene), held = scene.getObjectByName("held")!, place = new THREE.Vector3();
  for (const activity of [{ motion: "stand" }, { motion: "stand", gesture: { id: "drink", elapsedS: 1.2 } }, { motion: "sit" }] as PersonActivity[]) {
    settle(animator, activity);
    scene.updateMatrixWorld(true);
    const fore = scene.getObjectByName("foreR")!.getWorldPosition(new THREE.Vector3());
    assert.ok(held.getWorldPosition(place).distanceTo(fore) < 0.25, `${JSON.stringify(activity)}: ${place.distanceTo(fore).toFixed(2)} m from the elbow`);
  }
});

test("the thing somebody carries hangs in the hand, changes with the wish and goes away again", () => {
  const { scene } = buildPresetCharacter(PLAIN), animator = new PersonAnimator(scene), hand = scene.getObjectByName("held")!, inHand = () => hand.children.filter((child) => child.name === "held-thing") as THREE.Mesh[];
  assert.equal(inHand().length, 0);
  for (const { id } of HAND_THINGS) {
    animator.update({ motion: "stand", thing: id }, 0.05);
    assert.equal(inHand().length, 1, id);
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inHand()[0]!, true), size = box.getSize(new THREE.Vector3());
    assert.ok(Math.max(size.x, size.y, size.z) < 1.6 && box.min.y > -0.05, `${id} is ${size.y.toFixed(2)} m high and begins at ${box.min.y.toFixed(2)} m`);
  }
  const { geometry } = inHand()[0]!, other = buildPresetCharacter(PLAIN).scene;
  new PersonAnimator(other).update({ motion: "sit", thing: HAND_THINGS.at(-1)!.id }, 0.05);
  assert.equal((other.getObjectByName("held")!.children[0] as THREE.Mesh).geometry, geometry, "people share the shapes");
  settle(animator, { motion: "stand", thing: "watering-can" });
  const dry = inHand()[0]!.geometry;
  animator.update({ motion: "stand", thing: "watering-can", gesture: { id: "water-plants", elapsedS: 1.2 } }, 0.05);
  assert.notEqual(inHand()[0]!.geometry, dry, "water flows");
  animator.update({ motion: "stand" }, 0.05);
  assert.equal(inHand().length, 0);
});

test("the thing never leaves the hand while one pose flows into the next", () => {
  const { scene } = buildPresetCharacter(PLAIN), animator = new PersonAnimator(scene), hand = scene.getObjectByName("held")!, fore = scene.getObjectByName("foreR")!;
  const palm = new THREE.Vector3(...PALM).sub(new THREE.Vector3(...PERSON_SKELETON.foreR.at)).divideScalar(ART_VOXELS_PER_M);
  settle(animator, { motion: "stand", thing: "coffee" });
  for (let t = 0; t < 0.3; t += 0.02) {
    animator.update({ motion: "stand", thing: "coffee", gesture: { id: "drink", elapsedS: 1.4 + t } }, 0.02);
    scene.updateMatrixWorld(true);
    assert.ok(hand.getWorldPosition(new THREE.Vector3()).distanceTo(fore.localToWorld(palm.clone())) < 1e-6, `after ${t.toFixed(2)} s`);
  }
});

test("heroes keep their signature move: its glow is hidden before and after", () => {
  const { scene, animations } = buildPresetCharacter(HERO), clip = THREE.AnimationClip.findByName(animations, SIGNATURE_CLIP);
  assert.ok(clip);
  const animator = new PersonAnimator(scene, clip), glow = ["fx1", "fx2", "fx3"].flatMap((name) => scene.getObjectByName(name) ?? []), hidden = () => glow.every((bone) => bone.scale.x <= HIDDEN_SCALE * 1.01);
  assert.ok(glow.length > 0 && hidden());
  let seen = false;
  for (let t = 0; t < clip.duration; t += 0.05) { animator.update({ motion: "stand", dancing: true }, 0.05); seen ||= !hidden(); }
  assert.ok(seen, "the effect shows during the move");
  settle(animator, { motion: "stand" });
  assert.ok(hidden());
  for (const track of clip.tracks) assert.ok(scene.getObjectByName(track.name.split(".")[0]!), `${track.name} moves a part that exists`);
});

test("every hero's move only names parts of the new figure", () => {
  for (const id of KENNEY_CHARACTER_IDS.filter((each) => heroFor(each))) {
    const { scene, animations: [clip] } = buildPresetCharacter(id);
    for (const track of clip!.tracks) assert.ok(scene.getObjectByName(track.name.split(".")[0]!), `${id}: ${track.name}`);
  }
});

test("picker cards show the new figure standing", () => {
  const grid = sculptedGrid(PLAIN), height = grid.ny / ART_VOXELS_PER_M;
  assert.ok(height > 1.2 && height < 2.1);
  assert.notDeepEqual(grid.cells, sculptedGrid("character-male-a").cells);
});
