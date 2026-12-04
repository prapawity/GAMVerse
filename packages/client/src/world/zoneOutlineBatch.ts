import * as THREE from "three";

export type ZoneOutline = { x: number; z: number; width: number; depth: number; color: string };

/** Every zone's floor outline in one vertex-coloured LineSegments (one draw call instead of one per zone). */
export function createZoneOutlineBatch(outlines: readonly ZoneOutline[], y: number): THREE.LineSegments {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  for (const { x, z, width, depth, color: hex } of outlines) {
    const l = x - width / 2, r = x + width / 2, f = z - depth / 2, n = z + depth / 2;
    const corners = [[l, f], [r, f], [r, n], [l, n]] as const;
    color.set(/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#8ecae6");
    for (let i = 0; i < 4; i += 1) {
      const [ax, az] = corners[i]!, [bx, bz] = corners[(i + 1) % 4]!;
      positions.push(ax, y, az, bx, y, bz);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true }));
}
