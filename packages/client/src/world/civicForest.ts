import * as THREE from "three";
import { boxModelFor, loadBoxModelObject } from "../assets/boxModels/boxModels";
import { FOREST_TREES } from "./civicForestPlan";
export * from "./civicForestPlan";

/** Trees use the same voxel models as editable landscape props. */
export async function loadCivicForestThicket(widthM: number, depthM: number): Promise<THREE.Group> {
  const group = new THREE.Group();
  for (const tree of FOREST_TREES) {
    const model = boxModelFor(tree.asset);
    if (!model) continue;
    const object = await loadBoxModelObject(model);
    object.position.set(tree.x * widthM, 0, tree.z * depthM);
    object.scale.setScalar(tree.scale);
    group.add(object);
  }
  group.userData.realScale = true;
  return group;
}
