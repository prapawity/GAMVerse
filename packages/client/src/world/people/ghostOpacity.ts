import * as THREE from "three";

const ghostMaterialOverrides = new WeakMap<THREE.Mesh, { original: THREE.Material | THREE.Material[]; faded: THREE.Material[] }>();
const ghostModelOpacity = new WeakMap<THREE.Object3D, boolean>();

export function setGhostModelOpacity(model: THREE.Object3D, enabled: boolean) {
  if (ghostModelOpacity.get(model) === enabled) return;
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    let override = ghostMaterialOverrides.get(object);
    if (enabled) {
      if (!override) {
        const original = object.material;
        const originals = Array.isArray(original) ? original : [original];
        const faded = originals.map((material) => material.clone());
        override = { original, faded };
        ghostMaterialOverrides.set(object, override);
        object.material = Array.isArray(original) ? faded : faded[0]!;
      }
      for (const material of override.faded) {
        material.transparent = true;
        material.opacity = 0.4;
        material.depthWrite = false;
      }
    } else if (override) {
      object.material = override.original;
      for (const material of override.faded) material.dispose();
      ghostMaterialOverrides.delete(object);
    }
  });
  ghostModelOpacity.set(model, enabled);
}
