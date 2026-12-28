import type { RoomLayout } from "@gammyverse/shared";
import { findHouses } from "./firstPerson/houses";
import type { DomeShape, GroundPoint } from "./proximityGroupShape";

export type DomeRoom = { readonly x: number; readonly z: number; readonly width: number; readonly depth: number };
const cached = new WeakMap<RoomLayout, readonly DomeRoom[]>();
const NO_ROOMS: readonly DomeRoom[] = [];

/** Decorative exclusions include communal buildings. Open-air named places stay visible. */
export function proximityDomeRooms(layout: RoomLayout | null | undefined): readonly DomeRoom[] {
  if (!layout) return NO_ROOMS;
  let rooms = cached.get(layout);
  if (!rooms) {
    rooms = [...findHouses(layout), ...layout.zones.filter(zone => zone.kind !== "place")];
    cached.set(layout, rooms);
  }
  return rooms;
}
export const isInDomeRoom = (point: GroundPoint, rooms: readonly DomeRoom[]): boolean =>
  rooms.some(room => Math.abs(point.x - room.x) <= room.width / 2 && Math.abs(point.z - room.z) <= room.depth / 2);

/** Restricts the renderer's room mask to rectangles reached by this dome. */
export function domeReachesRoom(shape: DomeShape, room: DomeRoom): boolean {
  const dx = Math.max(0, Math.abs(shape.x - room.x) - room.width / 2);
  const dz = Math.max(0, Math.abs(shape.z - room.z) - room.depth / 2);
  return dx * dx + dz * dz <= shape.radius * shape.radius;
}
