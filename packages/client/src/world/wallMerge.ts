import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Merges the meshes of several wall segment groups into one mesh per material (a room's walls: plaster, trims, glass),
 * cutting a room from dozens of draw calls to a handful. Positions are baked in, so the result stands at the origin of
 * the groups' parent. Materials stay shared (never disposed by the caller); merged geometries are owned by the result.
 */
export function mergeWallGroups(groups: readonly THREE.Object3D[]): THREE.Group {
  const byMaterial = new Map<THREE.Material, { geometries: THREE.BufferGeometry[]; castShadow: boolean; renderOrder: number }>();
  for (const group of groups) {
    group.updateMatrixWorld(true);
    group.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) return;
      const geometry = (child.geometry as THREE.BufferGeometry).clone().applyMatrix4(child.matrixWorld);
      let entry = byMaterial.get(child.material);
      if (!entry) byMaterial.set(child.material, entry = { geometries: [], castShadow: false, renderOrder: child.renderOrder });
      entry.geometries.push(geometry);
      entry.castShadow ||= child.castShadow;
    });
  }
  const merged = new THREE.Group();
  for (const [material, { geometries, castShadow, renderOrder }] of byMaterial) {
    const geometry = mergeGeometries(geometries);
    geometries.forEach((part) => part.dispose());
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.renderOrder = renderOrder;
    mesh.userData.sharedRoomPropMaterials = true;
    merged.add(mesh);
  }
  return merged;
}
