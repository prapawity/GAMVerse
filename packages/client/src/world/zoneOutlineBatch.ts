import * as THREE from "three";
import type { MapArea } from "./surfaces/highestGround";

/** Above the ground, so that the line is not lost in it. */
const LIFT_M = 0.03;
/** A border runs along the edge of a floor, so the ground this far on both sides counts. */
const BESIDE_M = 0.15;

/** The borders of all rooms in one vertex-coloured LineSegments (one draw call instead of one per zone). Each side lies on the highest ground along it. */
export function createZoneOutlineBatch(zones: readonly (MapArea & { color: string })[], groundUnder: (area: MapArea) => number): THREE.LineSegments {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  for (const { x, z, width, depth, color: hex } of zones) {
    const l = x - width / 2, r = x + width / 2, f = z - depth / 2, n = z + depth / 2;
    const corners = [[l, f], [r, f], [r, n], [l, n]] as const;
    color.set(/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#8ecae6");
    for (let i = 0; i < 4; i += 1) {
      const [ax, az] = corners[i]!, [bx, bz] = corners[(i + 1) % 4]!;
      const y = LIFT_M + groundUnder({ x: (ax + bx) / 2, z: (az + bz) / 2, width: Math.abs(bx - ax) + BESIDE_M * 2, depth: Math.abs(bz - az) + BESIDE_M * 2 });
      positions.push(ax, y, az, bx, y, bz);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true }));
}
