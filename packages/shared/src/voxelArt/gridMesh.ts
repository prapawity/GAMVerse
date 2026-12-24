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

export function gridFaces(model: ArtGrid): ArtFace[] {
  const faces: ArtFace[] = [];
  for (const axis of [0, 1, 2] as const) for (const facing of [-1, 1] as const) {
    // Nothing ever shows the underside of a model that stands on the floor.
    if (axis === 1 && facing === -1) continue;
    collectFaces(model, axis, facing, faces);
  }
  return faces;
}

function collectFaces(model: ArtGrid, axis: 0 | 1 | 2, facing: -1 | 1, faces: ArtFace[]): void {
  const { nx, ny, nz } = model;
  const layers = [nx, ny, nz][axis]!;
  // In the plane of the face: (u, v) is (z, y) for sides, (x, z) for tops and (x, y) for fronts.
  const width = axis === 0 ? nz : nx, height = axis === 1 ? nz : ny;
  const at = (layer: number, u: number, v: number) => axis === 0 ? model.at(layer, v, u) : axis === 1 ? model.at(u, layer, v) : model.at(u, v, layer);
  const done = new Uint8Array(width * height);
  for (let layer = 0; layer < layers; layer += 1) {
    done.fill(0);
    const effectAt = (u: number, v: number) => cellEffect(at(layer, u, v));
    const visible = (u: number, v: number) => at(layer, u, v) !== 0 && at(layer + facing, u, v) === 0;
    // A rectangle may also run behind cubes that hide it: nobody sees that part and it saves many small pieces.
    const usable = (u: number, v: number, effect: number) => u < width && v < height && !done[v * width + u] && at(layer, u, v) !== 0 && effectAt(u, v) === effect;
    for (let v = 0; v < height; v += 1) for (let u = 0; u < width; u += 1) {
      if (done[v * width + u] || !visible(u, v)) continue;
      const effect = effectAt(u, v);
      let w = 1, lastSeen = 1;
      while (w < MAX_FACE_CUBES && usable(u + w, v, effect)) { w += 1; if (visible(u + w - 1, v)) lastSeen = w; }
      w = lastSeen;
      let h = 1, tall = 1;
      grow: while (h < MAX_FACE_CUBES && v + h < height) {
        let seen = false;
        for (let i = 0; i < w; i += 1) { if (!usable(u + i, v + h, effect)) break grow; seen ||= visible(u + i, v + h); }
        h += 1;
        if (seen) tall = h;
      }
      h = tall;
      for (let j = 0; j < h; j += 1) done.fill(1, (v + j) * width + u, (v + j) * width + u + w);
      faces.push(makeFace(model, at, axis, facing, layer, u, v, w, h, effect));
    }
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
