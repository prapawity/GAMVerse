import type { Box } from "../../assets/boxModels/boxModelTypes";

type Vector = readonly [number, number, number];
export type CreatureTransform = { position: Vector; rotation: Vector };
export type CreatureJoints = Record<string, CreatureTransform>;

/** Three.js XYZ Euler convention, also used when sampling parts into 2D sprite grids. */
function rotated([x, y, z]: Vector, [pitch, yaw, roll]: Vector): Vector {
  const a = Math.cos(pitch), b = Math.sin(pitch), c = Math.cos(yaw), d = Math.sin(yaw);
  const e = Math.cos(roll), f = Math.sin(roll), u = e * x - f * y, v = f * x + e * y, w = c * z - d * u;
  return [c * u + d * z, a * v - b * w, b * v + a * w];
}

/** Carry a joint from its neutral anchor to a target, without rotating about the floor. */
export function atJoint(anchor: Vector, target: Vector, rotation: Vector): CreatureTransform {
  const [x, y, z] = rotated(anchor, rotation);
  return { position: [target[0] - x, target[1] - y, target[2] - z], rotation };
}

export function posedPoint({ position, rotation }: CreatureTransform, point: Vector): Vector {
  const [x, y, z] = rotated(point, rotation);
  return [position[0] + x, position[1] + y, position[2] + z];
}

// Split long rotating links into short sections for the axis-aligned 2D voxel grid.
// The 3D rig instead rotates the intact meshes. This runs only on sprite cache misses.
const SECTION_M = 0.065;
export function rasterPart(out: Box[], boxes: readonly Box[], pose: CreatureTransform) {
  for (const [x, y, z, w, h, d, colour] of boxes) {
    const [pitch, yaw, roll] = pose.rotation;
    const drift = [w * Math.hypot(yaw, roll), h * Math.hypot(pitch, roll), d * Math.hypot(pitch, yaw)];
    const axis = drift.indexOf(Math.max(...drift));
    const count = Math.max(1, Math.ceil(drift[axis]! / SECTION_M));
    const sx = axis === 0 ? w / count : w, sy = axis === 1 ? h / count : h, sz = axis === 2 ? d / count : d;
    for (let n = 0; n < count; n++) {
      const t = n - (count - 1) / 2;
      const [px, py, pz] = posedPoint(pose, [x + (axis === 0 ? sx * t : 0), y + h / 2 + (axis === 1 ? sy * t : 0), z + (axis === 2 ? sz * t : 0)]);
      out.push([px, Math.max(0, py - sy / 2), pz, sx, sy, sz, colour]);
    }
  }
}
