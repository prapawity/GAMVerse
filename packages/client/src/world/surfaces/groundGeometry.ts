import * as THREE from "three";
import { ART_VOXELS_PER_M, type GroundRelief, type GroundSideFace } from "@gammyverse/shared";

const NORMAL = { north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] } as const;
/** Thin gaps can open where pieces of different length meet; a sheet of the same ground this far below them shows through instead of the sky. */
const SHEET_BELOW_CUBES = 1;

/** Four corners per piece; the caller gives them in turn, seen from outside against the clock. */
class Pieces {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  private readonly index: Uint32Array;
  private vertex = 0;
  private corner = 0;
  constructor(count: number) { this.position = new Float32Array(count * 12); this.normal = new Float32Array(count * 12); this.index = new Uint32Array(count * 6); }
  /** Places in art pixels. */
  add(corners: readonly (readonly [x: number, y: number, z: number])[], normal: readonly [number, number, number]): void {
    const first = this.vertex;
    for (const place of corners) {
      for (let i = 0; i < 3; i += 1) { this.position[this.vertex * 3 + i] = place[i]! / ART_VOXELS_PER_M; this.normal[this.vertex * 3 + i] = normal[i]!; }
      this.vertex += 1;
    }
    this.index.set([first, first + 1, first + 2, first, first + 2, first + 3], this.corner);
    this.corner += 6;
  }
  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(this.position, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(this.normal, 3));
    geometry.setIndex(new THREE.BufferAttribute(this.index, 1));
    return geometry;
  }
}

/** Every flat piece of the ground, and the meadow `marginPx` wide around the map. */
export function groundTopGeometry({ tops }: GroundRelief, widthPx: number, depthPx: number, marginPx: number): THREE.BufferGeometry {
  const around = [
    { left: -marginPx, right: widthPx + marginPx, top: -marginPx, bottom: 0, level: 0 }, { left: -marginPx, right: widthPx + marginPx, top: depthPx, bottom: depthPx + marginPx, level: 0 },
    { left: -marginPx, right: 0, top: 0, bottom: depthPx, level: 0 }, { left: widthPx, right: widthPx + marginPx, top: 0, bottom: depthPx, level: 0 },
  ];
  const lowest = tops.reduce((low, { level }) => Math.min(low, level), 0), sheet = { left: 0, right: widthPx, top: 0, bottom: depthPx, level: lowest - SHEET_BELOW_CUBES };
  // The sheet comes last, when nearly all of it is already hidden.
  const all = [...tops, ...around, ...(tops.length > 1 ? [sheet] : [])], pieces = new Pieces(all.length);
  for (const { left, right, top, bottom, level } of all) pieces.add([[left, level, bottom], [right, level, bottom], [right, level, top], [left, level, top]], [0, 1, 0]);
  return pieces.geometry();
}

/** The upright sides, with the attributes of the wall material; `layerOf` names the picture of a side. */
export function groundSideGeometry(sides: readonly GroundSideFace[], layerOf: (side: GroundSideFace) => number): THREE.BufferGeometry {
  const pieces = new Pieces(sides.length), texel = new Float32Array(sides.length * 12), colour = new Float32Array(sides.length * 12).fill(1);
  sides.forEach((side, i) => {
    const { facing, at, from, to, low, high } = side, layer = layerOf(side), [start, end] = facing === "south" || facing === "west" ? [from, to] : [to, from];
    const corner = (along: number, height: number) => (facing === "south" || facing === "north" ? [along, height, at] : [at, height, along]) as [number, number, number];
    pieces.add([corner(start, low), corner(end, low), corner(end, high), corner(start, high)], NORMAL[facing]);
    // Pictures of sides start at their upper edge.
    texel.set([start, high - low, layer, end, high - low, layer, end, 0, layer, start, 0, layer], i * 12);
  });
  const geometry = pieces.geometry();
  geometry.setAttribute("wallTexel", new THREE.BufferAttribute(texel, 3));
  geometry.setAttribute("wallColour", new THREE.BufferAttribute(colour, 3));
  return geometry;
}
