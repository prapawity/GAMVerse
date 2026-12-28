import * as THREE from "three";
import type { RoomLayout } from "@gammyverse/shared";
import { cityBackdrop } from "./cityBackdrop";

/** Instancing keeps a full district to one draw call for each material colour. */
export function createCityBackdrop(layout: RoomLayout) {
  const root = new THREE.Group();
  root.name = "Town surrounding city";
  const byColor = new Map<string, ReturnType<typeof cityBackdrop>[number][]>();
  for (const box of cityBackdrop(layout)) {
    const boxes = byColor.get(box.color) ?? [];
    boxes.push(box); byColor.set(box.color, boxes);
  }
  const geometry = new THREE.BoxGeometry(1, 1, 1), transform = new THREE.Object3D();
  for (const [color, boxes] of byColor) {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ color }), boxes.length);
    boxes.forEach((box, index) => {
      transform.position.set(box.x, box.y + box.height / 2, box.z);
      transform.scale.set(box.width, box.height, box.depth); transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
