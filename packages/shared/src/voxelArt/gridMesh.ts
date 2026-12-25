import { toneRgb } from "./artColour.js";
import { ART_VOXELS_PER_M, cellColour, cellEffect, type ArtGrid } from "./artGrid.js";

/**
 * Turns a model into flat rectangles for the 3D view. Rectangles follow the shape only: the colours go into a small
 * picture per rectangle, so a shelf full of painted books costs pixels instead of thousands of triangles.
 * Pure: the client packs the pictures into its texture and builds the geometry (assets/voxelArt/).
 */
export type ArtFace = {
  /** 0 = x, 1 = y, 2 = z, and which way along it the face looks. */
  axis: 0 | 1 | 2;
  facing: -1 | 1;
  /** Corners in metres around the model's ground centre, counter-clockwise seen from outside, starting at pixel (0, 0). */
  corners: readonly [Vec3, Vec3, Vec3, Vec3];
  /** Pixel coordinates of those corners. */
  uvs: readonly [Vec2, Vec2, Vec2, Vec2];
  width: number;
  height: number;
  /** 0xRRGGBB per pixel, row 0 first. */
  pixels: Uint32Array;
  effect: number;
};
type Vec2 = readonly [number, number];
type Vec3 = readonly [number, number, number];

/** Longest side of one face in cubes, so its picture always fits into a texture layer of the client. */
export const MAX_FACE_CUBES = 1024;
/** Baked shade per neighbouring cube that rises beside a face, and along the floor line. */
const CORNER_SHADE = 0.09, FLOOR_SHADE = 0.08, EDGE_LIGHT = 1.1;

/** `underside`: also the faces that look down, for limbs that lift off the floor. */
export function gridFaces(model: ArtGrid, { underside = false } = {}): ArtFace[] {
  const faces: ArtFace[] = [], found = survey(model);
  if (!found) return faces;
  for (const axis of [0, 1, 2] as const) for (const facing of [-1, 1] as const) {
    // Nothing ever shows the underside of a model that stands on the floor.
    if (axis === 1 && facing === -1 && !underside) continue;
    collectFaces(model, found, axis, facing, faces);
  }
  return faces;
}

/** One mark per layer, for the side that looks down the axis and the one that looks up it. */
type Sides = readonly [down: Uint8Array, up: Uint8Array];
/** The first and last filled cube along x, y and z, and the layers with a cube that has nothing in front of it. */
type Survey = { from: Vec3; to: Vec3; open: readonly [Sides, Sides, Sides] };

/**
 * One pass in the order of the memory. Large models have millions of cubes and only a few dozen layers with something
 * to see, and many small grids are mostly air, such as closed eyelids in the space of a head.
 */
function survey({ nx, ny, nz, cells }: ArtGrid): Survey | null {
  const sides = (layers: number): Sides => [new Uint8Array(layers), new Uint8Array(layers)], open = [sides(nx), sides(ny), sides(nz)] as const;
  const [[west, east], [below, above], [north, south]] = open, storey = nx * nz;
  let x0 = nx, y0 = ny, z0 = nz, x1 = -1, y1 = -1, z1 = -1;
  for (let y = 0, i = 0; y < ny; y += 1) for (let z = 0; z < nz; z += 1) for (let x = 0; x < nx; x += 1, i += 1) {
    if (cells[i] === 0) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
    if (y < y0) y0 = y; y1 = y;
    if (x === 0 || cells[i - 1] === 0) west[x] = 1;
    if (x === nx - 1 || cells[i + 1] === 0) east[x] = 1;
    if (y === 0 || cells[i - storey] === 0) below[y] = 1;
    if (y === ny - 1 || cells[i + storey] === 0) above[y] = 1;
    if (z === 0 || cells[i - nx] === 0) north[z] = 1;
    if (z === nz - 1 || cells[i + nx] === 0) south[z] = 1;
  }
  return x1 < 0 ? null : { from: [x0, y0, z0], to: [x1, y1, z1], open };
}

function collectFaces(model: ArtGrid, { from, to, open }: Survey, axis: 0 | 1 | 2, facing: -1 | 1, faces: ArtFace[]): void {
  const { nx, ny, nz, cells } = model;
  // In the plane of the face: (u, v) is (z, y) for sides, (x, z) for tops and (x, y) for fronts.
  const alongU = axis === 0 ? 2 : 0, alongV = axis === 1 ? 2 : 1, layers = [nx, ny, nz][axis]!, width = to[alongU] + 1, height = to[alongV] + 1;
  const at = (layer: number, u: number, v: number) => axis === 0 ? model.at(layer, v, u) : axis === 1 ? model.at(u, layer, v) : model.at(u, v, layer);
  // Every cube is looked at once per side, so the loops step through the cells directly instead of asking `at`.
  const steps = [1, nx * nz, nx], stepLayer = steps[axis]!, stepU = steps[alongU]!, stepV = steps[alongV]!, ahead = facing * stepLayer;
  const done = new Uint8Array(width * height), hasFaces = open[axis][facing < 0 ? 0 : 1];
  for (let layer = from[axis]; layer <= to[axis]; layer += 1) {
    if (!hasFaces[layer]) continue;
    const outermost = facing > 0 ? layer === layers - 1 : layer === 0;
    for (let v = from[alongV]; v < height; v += 1) for (let u = from[alongU], start = layer * stepLayer + v * stepV + u * stepU; u < width; u += 1, start += stepU) {
      if (cells[start] === 0 || (!outermost && cells[start + ahead] !== 0) || done[v * width + u]) continue;
      const effect = cellEffect(cells[start]!), corner = start, column = u;
      const seen = (cell: number) => outermost || cells[cell + ahead] === 0;
      // A rectangle may also run behind cubes that hide it: nobody sees that part and it saves many small pieces.
      const usable = (i: number, j: number) => { const cell = cells[corner + j * stepV + i * stepU]!; return cell !== 0 && !done[(v + j) * width + column + i] && cellEffect(cell) === effect; };
      let w = 1;
      for (let i = 1; u + i < width && i < MAX_FACE_CUBES && usable(i, 0); i += 1) if (seen(corner + i * stepU)) w = i + 1;
      let h = 1;
      for (let j = 1; v + j < height && j < MAX_FACE_CUBES; j += 1) {
        let any = false, i = 0;
        for (; i < w && usable(i, j); i += 1) any ||= seen(corner + j * stepV + i * stepU);
        if (i < w) break;
        if (any) h = j + 1;
      }
      for (let j = 0; j < h; j += 1) done.fill(1, (v + j) * width + u, (v + j) * width + u + w);
      faces.push(makeFace(model, at, axis, facing, layer, u, v, w, h, effect));
    }
    done.fill(0);
  }
}

type CellAt = (layer: number, u: number, v: number) => number;

function makeFace(model: ArtGrid, at: CellAt, axis: 0 | 1 | 2, facing: -1 | 1, layer: number, u: number, v: number, w: number, h: number, effect: number): ArtFace {
  const pixels = new Uint32Array(w * h);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const colour = cellColour(at(layer, u + i, v + j));
    pixels[j * w + i] = effect ? colour : toneRgb(colour, faceLight(at, axis, facing, layer, u + i, v + j));
  }
  const plane = layer + (facing > 0 ? 1 : 0), s = 1 / ART_VOXELS_PER_M;
  const corner = (pu: number, pv: number): Vec3 => {
    const [x, y, z] = axis === 0 ? [plane, pv, pu] : axis === 1 ? [pu, plane, pv] : [pu, pv, plane];
    return [(x! - model.nx / 2) * s, y! * s, (z! - model.nz / 2) * s];
  };
  const a = corner(u, v), b = corner(u + w, v), c = corner(u + w, v + h), d = corner(u, v + h);
  // (u, v, outward) is right-handed only for fronts, so the other two run the opposite way round.
  return (axis === 2) === (facing > 0)
    ? { axis, facing, corners: [a, b, c, d], uvs: [[0, 0], [w, 0], [w, h], [0, h]], width: w, height: h, pixels, effect }
    : { axis, facing, corners: [a, d, c, b], uvs: [[0, 0], [0, h], [w, h], [w, 0]], width: w, height: h, pixels, effect };
}

/** Soft shade in corners and at the floor, and a light rim on the open edges of a top. */
function faceLight(at: CellAt, axis: 0 | 1 | 2, facing: -1 | 1, layer: number, u: number, v: number): number {
  const beside = (du: number, dv: number) => (at(layer + facing, u + du, v + dv) ? 1 : 0);
  const walls = beside(-1, 0) + beside(1, 0) + beside(0, -1) + beside(0, 1);
  if (axis === 1) return walls === 0 && (!at(layer, u - 1, v) || !at(layer, u, v + 1)) ? EDGE_LIGHT : 1 - walls * CORNER_SHADE;
  return 1 - walls * CORNER_SHADE - (v === 0 ? FLOOR_SHADE : 0);
}
