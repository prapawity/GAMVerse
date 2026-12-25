import type { House, HouseDoor } from "./houses";

// The boxes and faces of roofs, ceilings and door beams. Roofs rise in steps, like everything else here is made of cubes.

export type Vec = readonly [number, number, number];
/** A flat face; its corners run counter-clockwise seen from the side that shows. `u` and `v` are metres along the face. */
export type Face = { corners: readonly [Vec, Vec, Vec, Vec]; normal: Vec; u: number; v: number; shade: number };

export const ROOF = { overhangM: 0.55, stepOutM: 0.375, stepUpM: 0.21875, eaveM: 0.125 } as const;
const BEAM_M = 0.16, BEAM_EVERY_M = 2.6, BELOW_ROOF_M = 0.02, LINTEL_M = 0.34, LINTEL_OUT_M = 0.04;
type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

const flat = (x0: number, x1: number, z0: number, z1: number, y: number, up: boolean, shade = 1): Face => ({
  corners: up ? [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]] : [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], normal: [0, up ? 1 : -1, 0], u: x1 - x0, v: z1 - z0, shade,
});
/** The four upright sides of a box. */
const sides = ({ x0, x1, y0, y1, z0, z1 }: Box, shade = 1): Face[] => [
  { corners: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], normal: [0, 0, 1], u: x1 - x0, v: y1 - y0, shade },
  { corners: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], normal: [0, 0, -1], u: x1 - x0, v: y1 - y0, shade },
  { corners: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], normal: [1, 0, 0], u: z1 - z0, v: y1 - y0, shade },
  { corners: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], normal: [-1, 0, 0], u: z1 - z0, v: y1 - y0, shade },
];
/** A frame around `inner` that fills `outer`, as four strips. */
const frame = (outer: Box, inner: Box, y: number, up: boolean): Face[] => [
  flat(outer.x0, outer.x1, outer.z0, inner.z0, y, up), flat(outer.x0, outer.x1, inner.z1, outer.z1, y, up), flat(outer.x0, inner.x0, inner.z0, inner.z1, y, up), flat(inner.x1, outer.x1, inner.z0, inner.z1, y, up),
].filter((face) => face.u > 0.001 && face.v > 0.001);
const shrink = (box: Box, by: number): Box => ({ ...box, x0: box.x0 + by, x1: box.x1 - by, z0: box.z0 + by, z1: box.z1 - by });
const boxOf = (house: House): Box => ({ x0: house.x - house.width / 2, x1: house.x + house.width / 2, z0: house.z - house.depth / 2, z1: house.z + house.depth / 2, y0: house.topY, y1: house.topY });

/** Tiles in steps from the eaves up to the ridge, with the boards under the eaves. `edge` faces are wood, `tiles` are roof. */
export function roofFaces(house: House): { tiles: Face[]; edge: Face[] } {
  const wall = boxOf(house), eaves = shrink(wall, -ROOF.overhangM), tiles: Face[] = [];
  const edge = [...frame(eaves, wall, house.topY, false), ...sides({ ...eaves, y1: house.topY + ROOF.eaveM })];
  let box = eaves, y = house.topY + ROOF.eaveM;
  tiles.push(...frame(eaves, shrink(eaves, 0.06), y, true));
  box = shrink(eaves, 0.06);
  while (true) {
    const top = y + ROOF.stepUpM, next = shrink(box, ROOF.stepOutM), last = next.x1 - next.x0 < ROOF.stepOutM || next.z1 - next.z0 < ROOF.stepOutM;
    tiles.push(...sides({ ...box, y0: y, y1: top }, 0.93));
    if (last) { tiles.push(flat(box.x0, box.x1, box.z0, box.z1, top, true, 1.08)); break; }
    tiles.push(...frame(box, next, top, true));
    box = next; y = top;
  }
  return { tiles, edge };
}

/** What one sees above oneself in a room: boards, and beams across the shorter way. */
export function ceilingFaces(house: House): { boards: Face[]; beams: Face[] } {
  const box = boxOf(house), y = house.topY - BELOW_ROOF_M, across = house.width >= house.depth, length = across ? house.width : house.depth, count = Math.max(1, Math.round(length / BEAM_EVERY_M)), beams: Face[] = [];
  for (let i = 0; i < count; i += 1) {
    const at = (across ? box.x0 : box.z0) + ((i + 0.5) / count) * length;
    const beam: Box = across ? { x0: at - BEAM_M / 2, x1: at + BEAM_M / 2, z0: box.z0, z1: box.z1, y0: y - BEAM_M, y1: y } : { x0: box.x0, x1: box.x1, z0: at - BEAM_M / 2, z1: at + BEAM_M / 2, y0: y - BEAM_M, y1: y };
    beams.push(flat(beam.x0, beam.x1, beam.z0, beam.z1, beam.y0, false, 0.9), ...sides(beam, 0.78).filter((face) => (across ? face.normal[0] : face.normal[2]) !== 0));
  }
  return { boards: [flat(box.x0, box.x1, box.z0, box.z1, y, false)], beams };
}

/** The beam over a doorway, so that a wall does not end in the air beside it. */
export function lintelFaces(door: HouseDoor): Face[] {
  const thick = door.wallThicknessM / 2 + LINTEL_OUT_M, half = door.widthM / 2, alongX = door.out[0] === 0;
  const box: Box = { x0: door.x - (alongX ? half : thick), x1: door.x + (alongX ? half : thick), z0: door.z - (alongX ? thick : half), z1: door.z + (alongX ? thick : half), y0: door.topY - LINTEL_M, y1: door.topY };
  return [...sides(box, 0.9), flat(box.x0, box.x1, box.z0, box.z1, box.y0, false, 0.7)];
}

export const SIGN = { heightM: 0.44, maxWidthM: 3.2, hangsM: 0.03, outM: 0.34 } as const;
/** Where the sign with the name of the place hangs: under the eaves, beside nothing and in front of the door, facing whoever comes. */
export function signFace(door: HouseDoor, widthM: number): Face {
  const half = Math.min(SIGN.maxWidthM, widthM) / 2, top = door.topY - SIGN.hangsM, bottom = top - SIGN.heightM, [ox, oz] = door.out, x = door.x + ox * SIGN.outM, z = door.z + oz * SIGN.outM;
  // Left and right as seen by somebody who looks at the door.
  const rx = oz, rz = -ox;
  return { corners: [[x - rx * half, bottom, z - rz * half], [x + rx * half, bottom, z + rz * half], [x + rx * half, top, z + rz * half], [x - rx * half, top, z - rz * half]], normal: [ox, 0, oz], u: half * 2, v: SIGN.heightM, shade: 1 };
}
