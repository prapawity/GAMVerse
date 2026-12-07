/** One box of a box model: [x, bottom y, z, width, height, depth, colour] in metres; +z is a prop's front, seats face -z.
 * The optional eighth value is a voxel animation channel (VOXEL_ANIM in shared). */
export type Box = readonly [x: number, y: number, z: number, w: number, h: number, d: number, color: string, anim?: number];
