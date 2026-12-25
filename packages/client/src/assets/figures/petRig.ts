import * as THREE from "three";
import { buildPet, petLook } from "@gammyverse/shared";
import { buildInTurn } from "./buildInTurn";
import { buildFigureRig } from "./figureRig";

/** Encloses every pet in every pose, wings spread and in the middle of a jump: what lies outside the picture is not drawn. */
const REACH = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 1);

/** One pet in 3D: a skinned mesh with a bone per joint, about 0.4 to 0.8 m high, its feet on the floor. */
export function buildPetRig(petId: string): THREE.Group {
  const { look, up, reach, belly, headLow, skeleton, parts } = buildPet(petLook(petId), "round"), scene = buildFigureRig(skeleton, parts, `pet:${petId}`);
  scene.traverse((node) => { if (node instanceof THREE.SkinnedMesh) node.boundingSphere = REACH.clone(); });
  // Plain numbers, so that every copy of the model brings its measures along.
  scene.userData.petMoves = { plan: look.plan, up, reach, belly, headLow };
  return scene;
}

const models = new Map<string, Promise<THREE.Group>>();
/** The model all copies of a pet are made from. It is kept, as the models of the characters are; after a failure the next wish tries again. */
export function loadPetModel(petId: string, build: (petId: string) => THREE.Group = buildPetRig): Promise<THREE.Group> {
  let model = models.get(petId);
  if (!model) {
    models.set(petId, model = buildInTurn(() => build(petId)));
    model.catch(() => models.delete(petId));
  }
  return model;
}
