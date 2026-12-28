import { InstancedMesh, Mesh, Sprite, type Object3D } from "three";

/** Release scene-owned GPU resources while leaving shared prop geometry and materials with their owner. */
export function disposeWorldObject(object: Object3D): void {
  if (object instanceof Mesh) {
    if (object instanceof InstancedMesh) object.dispose();
    if (!object.userData.sharedRoomPropGeometry) object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (!object.userData.sharedRoomPropMaterials) materials.forEach(material => material.dispose());
  } else if (object instanceof Sprite) {
    object.material.map?.dispose();
    object.material.dispose();
  }
}
