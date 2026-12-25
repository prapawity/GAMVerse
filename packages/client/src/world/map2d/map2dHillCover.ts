import type { GroundHeight, RoomLayoutFloor } from "@gammyverse/shared";
import { MAP2D_VERTICAL_LIFT_RATIO, type Map2dPoint } from "./map2dProjection";

/** A thing that stands on the ground: its middle and half of its size. */
export type StandingThing = Map2dPoint & { halfWidthM: number; halfDepthM: number };
/** Part of the painted ground, in metres as drawn, that has to be drawn again over a thing behind a hill. */
export type HillCover = { depth: number; left: number; right: number; far: number; near: number };

/** Lower things hide nobody. */
const HIDING_RISE_M = 0.25;
/** Sprites are a little wider than the ground they stand on. */
const SPRITE_MARGIN_M = 0.6;

/** Far edge of a hill at `x`, or null beside it. */
function farEdge(hill: RoomLayoutFloor, x: number): number | null {
  const across = (x - hill.x) / (hill.width / 2);
  if (Math.abs(across) >= 1) return null;
  return hill.z - (hill.depth / 2) * (hill.shape === "round" ? Math.sqrt(1 - across * across) : 1);
}

/** The ground is drawn before everything that stands on it, so a hill has to be drawn again over the feet of whoever stands behind it. */
export function hillCovers(floors: readonly RoomLayoutFloor[], heightAt: GroundHeight, things: readonly StandingThing[]): HillCover[] {
  const hills = floors.filter((floor) => (floor.rise ?? 0) >= HIDING_RISE_M);
  if (!hills.length) return [];
  return things.flatMap((thing) => hills.flatMap((hill): HillCover[] => {
    const edge = farEdge(hill, thing.x), rise = hill.rise!, base = thing.z + thing.halfDepthM;
    if (edge === null || base > edge || base <= edge - rise * MAP2D_VERTICAL_LIFT_RATIO || rise - heightAt(thing.x, thing.z) < HIDING_RISE_M) return [];
    const reach = thing.halfWidthM + SPRITE_MARGIN_M;
    return [{ depth: edge, left: Math.max(hill.x - hill.width / 2, thing.x - reach), right: Math.min(hill.x + hill.width / 2, thing.x + reach), far: edge - rise * MAP2D_VERTICAL_LIFT_RATIO, near: edge }];
  }));
}
