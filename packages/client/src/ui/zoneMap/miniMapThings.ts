import type { Position } from "@gammyverse/shared";
import type { ZoneMapRegion } from "./zoneMapModel";

/** The number on the house of a team. Teams without a number in their name have none. */
export function teamNumbers(regions: readonly ZoneMapRegion[]): { id: string; text: string; x: number; z: number }[] {
  return regions.flatMap(({ id, category, teamNumber, label, x, z }) => {
    const text = category === "team" ? teamNumber?.toString() ?? label.match(/\d+/)?.[0] : undefined;
    return text ? [{ id, text, x, z }] : [];
  });
}

/** Everybody else as one path of dots: lines without a length, which round caps make visible at the same size at every scale. */
export function dotsOf(people: Iterable<readonly [string, Position]>, ownId: string | null): string {
  let dots = "";
  for (const [id, { x, z }] of people) if (id !== ownId) dots += `M${x.toFixed(1)} ${z.toFixed(1)}h0`;
  return dots;
}
