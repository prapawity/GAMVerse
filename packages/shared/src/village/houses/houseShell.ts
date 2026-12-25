import type { ShellLook } from "../designTypes.js";
import type { Side, WallLook } from "../mapPen.js";
import type { RoomPen } from "../roomPen.js";
import { OUTER_WALL_M, type HousePlan, type HouseSideDoor } from "./forms.js";

/** The middle of an outer wall lies this far outside the room. */
const HALF_M = OUTER_WALL_M / 2;
export const FRONT_DOOR_M = 2, SIDE_DOOR_M = 1.6;
type Edge = { side: Side; /** The line of the wall. */ line: number; from: number; to: number };

/** The outline of a house whose parts stand side by side: each wall once, as long as it is straight. */
function edgesOf(parts: HousePlan["parts"]): Edge[] {
  const last = parts.at(-1)!, end = last.x + last.width, edges: Edge[] = [{ side: "north", line: 0, from: 0, to: end }, { side: "west", line: 0, from: 0, to: parts[0]!.depth }, { side: "east", line: end, from: 0, to: last.depth }];
  parts.forEach((part, i) => {
    const before = parts[i - 1], after = parts[i + 1];
    if (before?.depth === part.depth) { edges.at(-1)!.to += part.width; return; }
    // Where the depth changes, the deeper part has a wall beside the shallower one.
    if (before) edges.push({ side: before.depth < part.depth ? "west" : "east", line: part.x, from: Math.min(before.depth, part.depth) + HALF_M, to: Math.max(before.depth, part.depth) });
    // Its south wall ends at the wall of a deeper part beside it.
    edges.push({ side: "south", line: part.depth, from: part.x + (before && before.depth > part.depth ? HALF_M : 0), to: part.x + part.width - (after && after.depth > part.depth ? HALF_M : 0) });
  });
  return edges;
}

/** Floor, outer walls and doors of a house. Walls are named after their side (`team-1-wall-s`), a second one on a side gets a number. */
export function drawShell(pen: RoomPen, plan: HousePlan, { floor, wall, outside, height }: ShellLook, sideDoor?: HouseSideDoor): void {
  const { map, id, mirrored } = pen, { parts, door, terrace } = plan, shallow = Math.min(...parts.map(({ depth }) => depth)), names = new Map<string, number>();
  const named = (name: string) => { const number = (names.get(name) ?? 0) + 1; names.set(name, number); return number > 1 ? `${id}-${name}${number}` : `${id}-${name}`; };
  // One floor under all parts, and one more under each part that reaches farther: no seam lies in the middle of a room.
  const floors = [{ x: 0, width: pen.width, from: -HALF_M, to: shallow + HALF_M }, ...parts.filter(({ depth }) => depth > shallow).map(({ x, width, depth }) => ({ x, width, from: shallow + HALF_M, to: depth + HALF_M }))];
  for (const { x, width, from, to } of floors) map.floor(named("floor"), { x: pen.worldX(x + width / 2), z: pen.worldZ((from + to) / 2), width: width + 2 * HALF_M, depth: to - from }, floor);
  for (const { side, line, from, to } of edgesOf(parts)) {
    const flat = side === "north" || side === "south", off = side === "north" || side === "west" ? -HALF_M : HALF_M, middle = (from + to) / 2, long = to - from + 2 * HALF_M;
    const seen = mirrored && !flat ? (side === "west" ? "east" : "west") : side, inner = seen === "north" || seen === "west", wallId = named(`wall-${seen[0]}`);
    const looks: readonly [front: WallLook, back: WallLook] = inner ? [wall, outside] : [outside, wall];
    map.wall(wallId, flat ? "horizontal" : "vertical", pen.worldX(flat ? middle : line + off), pen.worldZ(flat ? line + off : middle), long, ...looks, height);
    const open = (kind: string, at: number, width: number) => map.door(`${id}-door-${kind}`, wallId, (at - middle) * (flat && mirrored ? -1 : 1), width);
    if (side === "south" && line === door.z && from <= door.x && door.x <= to) open("front", door.x, FRONT_DOOR_M);
    if (side === "west" && terrace && line === terrace.x) open("deck", terrace.z, SIDE_DOOR_M);
    if (sideDoor?.side === side && line === (side === "west" ? 0 : pen.width)) open("side", sideDoor.at, SIDE_DOOR_M);
  }
}
