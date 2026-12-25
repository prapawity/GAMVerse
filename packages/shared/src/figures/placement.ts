export type Vec3 = readonly [number, number, number];
/** Turn in radians about x (negative lifts a limb forward), y and z, applied in the order y, x, z; and a shift in cubes. */
export type JointPose = { turn?: Vec3; shift?: Vec3 };

/** Turn followed by a move: three rows of the matrix, then the move. */
export type Placement = readonly [number, number, number, number, number, number, number, number, number, number, number, number];
export const STILL: Placement = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

/** The placement that turns a part around its joint and shifts it. Same order as Three's "YXZ". */
export function placementOf(pose: JointPose | undefined, joint: Vec3): Placement {
  const [ax, ay, az] = pose?.turn ?? [0, 0, 0], [dx, dy, dz] = pose?.shift ?? [0, 0, 0], [jx, jy, jz] = joint;
  const a = Math.cos(ax), b = Math.sin(ax), c = Math.cos(ay), d = Math.sin(ay), e = Math.cos(az), f = Math.sin(az);
  const m = [c * e + d * f * b, d * e * b - c * f, a * d, a * f, a * e, -b, c * f * b - d * e, d * f + c * e * b, a * c] as const;
  return [...m, jx + dx - (m[0] * jx + m[1] * jy + m[2] * jz), jy + dy - (m[3] * jx + m[4] * jy + m[5] * jz), jz + dz - (m[6] * jx + m[7] * jy + m[8] * jz)] as const;
}
/** First `inner`, then `outer`. */
export function combine(outer: Placement, inner: Placement): Placement {
  const row = (r: number, c: number) => outer[r * 3]! * inner[c]! + outer[r * 3 + 1]! * inner[3 + c]! + outer[r * 3 + 2]! * inner[6 + c]!;
  const [x, y, z] = moved(outer, [inner[9], inner[10], inner[11]]);
  return [row(0, 0), row(0, 1), row(0, 2), row(1, 0), row(1, 1), row(1, 2), row(2, 0), row(2, 1), row(2, 2), x, y, z];
}
export const moved = (p: Placement, [x, y, z]: Vec3): Vec3 => [p[0] * x + p[1] * y + p[2] * z + p[9], p[3] * x + p[4] * y + p[5] * z + p[10], p[6] * x + p[7] * y + p[8] * z + p[11]];
/** Undoes a placement: the turn is transposed. */
export const movedBack = (p: Placement, [x, y, z]: Vec3): Vec3 => {
  const a = x - p[9], b = y - p[10], c = z - p[11];
  return [p[0] * a + p[3] * b + p[6] * c, p[1] * a + p[4] * b + p[7] * c, p[2] * a + p[5] * b + p[8] * c];
};
export const turnOnly = (p: Placement): Placement => [p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], 0, 0, 0];
export const movedTo = (p: Placement, [x, y, z]: Vec3): Placement => [p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], x, y, z];

const NEARLY = 1e-6;
export const isUnturned = (p: Placement) => Math.abs(p[0] - 1) + Math.abs(p[4] - 1) + Math.abs(p[8] - 1) < NEARLY;
