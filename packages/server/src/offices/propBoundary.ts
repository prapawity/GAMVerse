import type { RoomLayoutProp } from "@gammyverse/shared";

export type MapSize = { width: number; depth: number };
/** Size in metres of a map that was saved before maps had one. */
export const DEFAULT_MAP_SIZE: MapSize = { width: 200, depth: 250 };

export function isPropInside(prop: Pick<RoomLayoutProp, "x" | "z" | "width" | "depth" | "rotation">, size: MapSize) {
  const cos = Math.abs(Math.cos(prop.rotation)), sin = Math.abs(Math.sin(prop.rotation));
  return Math.abs(prop.x) + (prop.width * cos + prop.depth * sin) / 2 <= size.width / 2
    && Math.abs(prop.z) + (prop.depth * cos + prop.width * sin) / 2 <= size.depth / 2;
}

/** How many props a new map size would leave outside. Props that are outside already do not block the map. */
export const countPropsCutOff = (props: readonly RoomLayoutProp[], before: MapSize, after: MapSize) =>
  props.filter((prop) => !isPropInside(prop, after) && isPropInside(prop, before)).length;
