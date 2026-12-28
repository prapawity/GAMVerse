import { doorLeaves, groundHeight, wallPieces, type RoomLayout } from "@gammyverse/shared";

// The views may have different props (for example, during a ride). The wall geometry
// and level lookup only depend on these immutable parts of the office.
type WallPlan = {
  ground: RoomLayout["ground"]; floors: RoomLayout["floors"]; dimensions: RoomLayout["dimensions"];
  zones: RoomLayout["zones"]; doors: RoomLayout["doors"];
  heightAt: ReturnType<typeof groundHeight>; pieces: ReturnType<typeof wallPieces>; leaves: ReturnType<typeof doorLeaves>;
};
const plans = new WeakMap<RoomLayout["walls"], WallPlan>();

export function existingWallPlan({ walls, doors, dimensions, zones, floors, ground }: RoomLayout) {
  const plan = plans.get(walls);
  return plan && plan.doors === doors && plan.zones === zones && plan.dimensions === dimensions &&
    plan.floors === floors && plan.ground === ground ? plan : undefined;
}

export function wallPlan(layout: RoomLayout, heightAt?: WallPlan["heightAt"]): WallPlan {
  const known = existingWallPlan(layout);
  if (known) return known;
  const { ground, floors, dimensions, zones, doors } = layout;
  const plan = { ground, floors, dimensions, zones, doors, heightAt: heightAt ?? groundHeight(layout), pieces: wallPieces(layout), leaves: doorLeaves(layout) };
  plans.set(layout.walls, plan);
  return plan;
}
