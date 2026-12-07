import * as THREE from "three";

/**
 * Diagnostics: counts visible drawable objects (meshes, instanced meshes, sprites, lines) by a readable label, so the
 * draw calls in __gammyverseRuntimeMetrics() can be traced to parts of the scene. Not used by rendering.
 */
export function sceneDrawBreakdown(scene: THREE.Object3D): Record<string, number> {
  const counts: Record<string, number> = {};
  const visit = (object: THREE.Object3D, label: string) => {
    if (!object.visible) return;
    const own = object.name || (object.userData.officeMapPropId ? "props (non-instanced)" : object.userData.boxModelId ? "" : "");
    const next = own && label.split(" / ").length < 2 ? `${label} / ${own}` : label;
    const drawable = object instanceof THREE.Mesh || object instanceof THREE.Sprite || object instanceof THREE.Line || object instanceof THREE.Points;
    if (drawable) {
      const geometry = (object as THREE.Mesh).geometry?.type ?? "";
      const material = (object as THREE.Mesh).material;
      const materialType = Array.isArray(material) ? "multi" : material?.type ?? "";
      const kind = `${object instanceof THREE.InstancedMesh ? "instanced" : object.constructor.name} ${geometry} ${materialType}`;
      const key = `${next} [${kind}]`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    for (const child of object.children) visit(child, next);
  };
  for (const child of scene.children) visit(child, child.name || child.constructor.name);
  return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]));
}
