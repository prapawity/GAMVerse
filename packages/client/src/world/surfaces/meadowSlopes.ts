import * as THREE from "three";
import { ART_VOXELS_PER_M, type GroundRelief } from "@gammyverse/shared";

// A map can end on a terrace while the meadow around it lies lower. Seen from the terrace the world then stops at a
// ruler line. So the meadow rises to every edge of the map in a long soft slope.

/** Length of the slope outside the map. */
export const SLOPE_M = 16;
type Stretch = { from: number; to: number; level: number };
type Edge = "north" | "south" | "west" | "east";

/** Heights along one edge of the map, in pixels and cubes; neighbours of one height are one stretch. */
export function edgeLevels({ tops }: Pick<GroundRelief, "tops">, widthPx: number, depthPx: number, edge: Edge): Stretch[] {
  const flat = edge === "north" || edge === "south";
  const along = tops.filter((top) => (edge === "north" ? top.top === 0 : edge === "south" ? top.bottom === depthPx : edge === "west" ? top.left === 0 : top.right === widthPx))
    .map((top): Stretch => (flat ? { from: top.left, to: top.right, level: top.level } : { from: top.top, to: top.bottom, level: top.level })).sort((a, b) => a.from - b.from);
  const joined: Stretch[] = [];
  for (const stretch of along) { const last = joined.at(-1); if (last && last.level === stretch.level && last.to === stretch.from) last.to = stretch.to; else joined.push({ ...stretch }); }
  return joined;
}

/** How high the meadow is at a place outside the map; places in metres from the north-west corner. `edgeM` gives the height of the map at its edge. */
export function slopeHeightM(x: number, z: number, widthM: number, depthM: number, edgeM: (x: number, z: number) => number): number {
  const away = Math.max(-x, x - widthM, -z, z - depthM), inside = (value: number, size: number) => Math.min(size - 0.05, Math.max(0.05, value));
  return away >= SLOPE_M ? 0 : Math.max(0, edgeM(inside(x, widthM), inside(z, depthM))) * (1 - Math.max(0, away) / SLOPE_M);
}

/** The slopes as one shape, or null where the map ends as low as the meadow. */
export function meadowSlopeGeometry(relief: Pick<GroundRelief, "tops">, widthPx: number, depthPx: number): THREE.BufferGeometry | null {
  const m = (px: number) => px / ART_VOXELS_PER_M, position: number[] = [], width = m(widthPx), depth = m(depthPx);
  type Point = readonly [number, number, number];
  /** Every triangle is turned so that it looks up, or away from what is behind it. */
  const add = (a: Point, b: Point, c: Point, out: Point) => {
    const u = b.map((v, i) => v - a[i]!), v = c.map((value, i) => value - a[i]!), facing = (u[1]! * v[2]! - u[2]! * v[1]!) * out[0] + (u[2]! * v[0]! - u[0]! * v[2]!) * out[1] + (u[0]! * v[1]! - u[1]! * v[0]!) * out[2];
    position.push(...a, ...(facing >= 0 ? [...b, ...c] : [...c, ...b]));
  };
  const ends: Record<Edge, Stretch[]> = { north: [], south: [], west: [], east: [] };
  for (const edge of Object.keys(ends) as Edge[]) {
    const flat = edge === "north" || edge === "south", line = edge === "north" || edge === "west" ? 0 : flat ? depth : width, sign = edge === "north" || edge === "west" ? -1 : 1, stretches = (ends[edge] = edgeLevels(relief, widthPx, depthPx, edge));
    const at = (along: number, away: number, y: number): Point => (flat ? [along, y, line + sign * away] : [line + sign * away, y, along]);
    stretches.forEach(({ from, to, level }, i) => {
      if (level <= 0) return;
      const [a, b, high] = [m(from), m(to), m(level)];
      add(at(a, 0, high), at(b, 0, high), at(b, SLOPE_M, 0), [0, 1, 0]);
      add(at(a, 0, high), at(b, SLOPE_M, 0), at(a, SLOPE_M, 0), [0, 1, 0]);
      // Where the next stretch is lower, the side of this slope shows.
      for (const [next, along, way] of [[stretches[i - 1], a, -1], [stretches[i + 1], b, 1]] as const) if (next && next.level < level) add(at(along, 0, high), at(along, 0, m(Math.max(0, next.level))), at(along, SLOPE_M, 0), flat ? [way, 0, 0] : [0, 0, way]);
    });
  }
  for (const [edge, x, z, sx, sz] of [["north", 0, 0, -1, -1], ["north", width, 0, 1, -1], ["south", 0, depth, -1, 1], ["south", width, depth, 1, 1]] as const) {
    const level = (sx < 0 ? ends[edge][0] : ends[edge].at(-1))?.level ?? 0;
    if (level <= 0) continue;
    const top: Point = [x, m(level), z], far: Point = [x + sx * SLOPE_M, 0, z + sz * SLOPE_M];
    add(top, [x + sx * SLOPE_M, 0, z], far, [0, 1, 0]);
    add(top, far, [x, 0, z + sz * SLOPE_M], [0, 1, 0]);
  }
  if (!position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  // Lit like the flat ground on both sides, so that no line shows where they meet.
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(Float32Array.from({ length: position.length }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}
