import type { Position } from "./index.js";

/** Between two people who arrive: near enough to talk, far enough that no name covers a head. */
export const ARRIVAL_SPACING_M = 1.5;
/** People on each side of the first one before the next row begins. */
const FIRST_ROW_SIDE = 3;
const SIDE = 10;

/**
 * Where people arrive, in the order in which the places are taken. The camera looks along z, so a row lies along x:
 * people stand side by side. Every other row is shifted by half a place, so nobody hides the one behind.
 */
export function arrivalPlaces(spawn: Position): Position[] {
  const side = 2 * SIDE + 1;
  return Array.from({ length: side * side }, (_, index) => ({ column: index % side - SIDE, row: Math.floor(index / side) - SIDE }))
    .map(place => ({ ...place, round: Math.max(Math.ceil(Math.abs(place.column) / FIRST_ROW_SIDE), Math.abs(place.row)) }))
    .sort((a, b) => a.round - b.round || Math.abs(a.row) - Math.abs(b.row) || a.row - b.row || Math.abs(a.column) - Math.abs(b.column))
    .map(({ column, row }) => ({ x: spawn.x + (column + (row % 2 ? 0.5 : 0)) * ARRIVAL_SPACING_M, z: spawn.z + row * ARRIVAL_SPACING_M }));
}
