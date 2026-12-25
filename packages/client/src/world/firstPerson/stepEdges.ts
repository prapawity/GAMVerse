import * as THREE from "three";
import type { Vec } from "./roofShapes";
import { ART_VOXELS_PER_M, type GroundPlan, type GroundRelief, type Rgb } from "@gammyverse/shared";

// The front edge of every step gets a dark strip, on its tread and on its front. Steps of one colour melt into a ramp
// for eyes that see little contrast, from above as well as from below.

/** Dark brown, at least three times as dark as every paving. */
export const STEP_EDGE_COLOUR: Rgb = 0x4a2e1c;
/** Width of the strip on the tread and on the front, in cubes of 1/32 m. */
export const STEP_EDGE_CUBES = { tread: 2, front: 1 } as const;
/** Lifted so that it does not flicker with the stone below it. */
const LIFT_M = 0.004;

export type StepEdge = { facing: "north" | "south" | "west" | "east"; at: number; from: number; to: number; level: number };
/** Fronts of steps, in pixels of the map. */
export function stepEdges(plan: Pick<GroundPlan, "floors">, relief: Pick<GroundRelief, "sides">): StepEdge[] {
  return relief.sides.filter(({ floor, facing }) => { const steps = plan.floors[floor]?.steps; return steps !== undefined && isFront(steps, facing); }).map(({ facing, at, from, to, high }) => ({ facing, at, from, to, level: high }));
}
/** The side one meets when walking up; the flanks of a flight have no nosing. */
const FRONT_OF: Record<NonNullable<GroundPlan["floors"][number]["steps"]>, StepEdge["facing"]> = { north: "south", south: "north", west: "east", east: "west" };
const isFront = (steps: keyof typeof FRONT_OF, facing: StepEdge["facing"]) => FRONT_OF[steps] === facing;

/** All strips as one shape; the map begins at 0, 0. */
export function stepEdgeGeometry(edges: readonly StepEdge[]): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], index: number[] = [], m = (px: number) => px / ART_VOXELS_PER_M;
  const add = (corners: readonly [Vec, Vec, Vec, Vec], [nx, ny, nz]: Vec) => {
    const first = position.length / 3, [a, b, c] = corners;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const turned = (u[1]! * v[2]! - u[2]! * v[1]!) * nx + (u[2]! * v[0]! - u[0]! * v[2]!) * ny + (u[0]! * v[1]! - u[1]! * v[0]!) * nz < 0;
    for (const corner of corners) { position.push(...corner); normal.push(nx, ny, nz); }
    index.push(...(turned ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((i) => first + i));
  };
  for (const { facing, at, from, to, level } of edges) {
    const alongX = facing === "north" || facing === "south", sign = facing === "south" || facing === "east" ? 1 : -1, front = m(at) + sign * LIFT_M, back = m(at) - sign * m(STEP_EDGE_CUBES.tread), top = m(level) + LIFT_M, low = m(level - STEP_EDGE_CUBES.front);
    const corner = (along: number, away: number, y: number): Vec => (alongX ? [m(along), y, away] : [away, y, m(along)]);
    add([corner(from, front, top), corner(to, front, top), corner(to, back, top), corner(from, back, top)], [0, 1, 0]);
    add([corner(from, front, low), corner(to, front, low), corner(to, front, top), corner(from, front, top)], alongX ? [0, 0, sign] : [sign, 0, 0]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

export function stepEdgeMesh(plan: GroundPlan, relief: GroundRelief): THREE.Mesh | null {
  const edges = stepEdges(plan, relief);
  if (!edges.length) return null;
  const mesh = new THREE.Mesh(stepEdgeGeometry(edges), new THREE.MeshLambertMaterial({ color: STEP_EDGE_COLOUR }));
  mesh.name = "Edges of steps";
  mesh.raycast = () => {};
  return mesh;
}
