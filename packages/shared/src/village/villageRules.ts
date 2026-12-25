import { artModelDef } from "../artLibrary/index.js";
import { campusWorldFromConfig, isPositionWalkable } from "../index.js";
import { roomPropSeatAnchors, type RoomLayout, type RoomLayoutProp } from "../roomLayout.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { DOOR_CLEARANCE_M } from "../propPlacementRules.js";
import { roomWallSolidSegments } from "../roomWallSegments.js";
import { blockedArea, type Area } from "./mapPen.js";

/** Things may touch, and may overlap by this much where models are narrower than their box. */
const TOUCH_M = 0.03;
const CELL_M = 0.25, SEAT_REACH_M = 1, GRID_M = 4;

type Rect = { id: string; name: string; left: number; right: number; top: number; bottom: number };
const rect = (id: string, name: string, { x, z, width, depth }: Area): Rect => ({ id, name, left: x - width / 2, right: x + width / 2, top: z - depth / 2, bottom: z + depth / 2 });
const overlap = (a: Rect, b: Rect) => a.left < b.right - TOUCH_M && b.left < a.right - TOUCH_M && a.top < b.bottom - TOUCH_M && b.top < a.bottom - TOUCH_M;
const at = (prop: { x: number; z: number }) => `(${prop.x.toFixed(1)}, ${prop.z.toFixed(1)})`;

/** Squares of ground with the things that stand there, so that each thing is compared with its neighbours only. */
function neighbours(rects: readonly Rect[]): (item: Rect) => Rect[] {
  const cells = new Map<string, Rect[]>(), each = (item: Rect, use: (key: string) => void) => { for (let x = Math.floor(item.left / GRID_M); x <= Math.floor(item.right / GRID_M); x += 1) for (let z = Math.floor(item.top / GRID_M); z <= Math.floor(item.bottom / GRID_M); z += 1) use(`${x},${z}`); };
  for (const item of rects) each(item, (key) => { const cell = cells.get(key); if (cell) cell.push(item); else cells.set(key, [item]); });
  return (item) => { const found = new Set<Rect>(); each(item, (key) => cells.get(key)?.forEach((other) => found.add(other))); return [...found]; };
}

/** All places a person reaches on foot from the spawn point, as a question. */
export function reachableFromSpawn(layout: RoomLayout): (x: number, z: number, withinM: number) => boolean {
  const world = campusWorldFromConfig({ version: 1, layout }), { width, depth } = layout.dimensions!, columns = Math.floor(width / CELL_M), rows = Math.floor(depth / CELL_M);
  const seen = new Uint8Array(columns * rows), centre = (i: number, size: number) => (i + 0.5) * CELL_M - size / 2, index = (x: number, z: number) => Math.floor((z + depth / 2) / CELL_M) * columns + Math.floor((x + width / 2) / CELL_M);
  const spawn = layout.spawnPoint ?? { x: 0, z: 0 }, queue = [index(spawn.x, spawn.z)];
  seen[queue[0]!] = 1;
  while (queue.length) {
    const cell = queue.pop()!, column = cell % columns, row = (cell - column) / columns;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const c = column + dx, r = row + dz, next = r * columns + c;
      if (c < 0 || r < 0 || c >= columns || r >= rows || seen[next] || !isPositionWalkable({ x: centre(c, width), z: centre(r, depth) }, world)) continue;
      seen[next] = 1; queue.push(next);
    }
  }
  return (x, z, withinM) => {
    const reach = Math.ceil(withinM / CELL_M);
    for (let dz = -reach; dz <= reach; dz += 1) for (let dx = -reach; dx <= reach; dx += 1) {
      const px = x + dx * CELL_M, pz = z + dz * CELL_M;
      if (Math.hypot(dx, dz) * CELL_M <= withinM && Math.abs(px) < width / 2 && Math.abs(pz) < depth / 2 && seen[index(px, pz)]) return true;
    }
    return false;
  };
}

/** On the 2D map one looks from the south: a thing hides this much ground north of its foot for each metre of its height. Things up to this height hide nobody who sits behind them; and a sitter needs this much of the view. */
const HIDES_M_PER_M = 0.75, LOW_ENOUGH_M = 1.15, SITTER_M = { width: 0.5, height: 1.2 } as const, MAY_HIDE = 0.4;
/** Seats that disappear behind a tall thing south of them. Desks, tables and other seats do not count: people sit at them. */
const PEOPLE_SIT_AT = /^gv-desk-/;
export function hiddenSeats(layout: Pick<RoomLayout, "props">): string[] {
  const tall = layout.props.flatMap((prop) => { const def = artModelDef(prop.asset); if (!def || prop.elevation || def.wall !== undefined || def.top !== undefined || def.seat !== undefined || PEOPLE_SIT_AT.test(prop.asset) || def.size[1] / ART_VOXELS_PER_M <= LOW_ENOUGH_M) return []; const turned = Math.round(prop.rotation / (Math.PI / 2)) % 2 !== 0; return [{ prop, width: def.size[turned ? 2 : 0] / ART_VOXELS_PER_M, depth: def.size[turned ? 0 : 2] / ART_VOXELS_PER_M, high: def.size[1] / ART_VOXELS_PER_M }]; });
  return layout.props.filter((prop) => artModelDef(prop.asset)?.seat !== undefined && !prop.elevation).flatMap((seat) => {
    const top = seat.z - SITTER_M.height * HIDES_M_PER_M, hiding = tall.find(({ prop, width, depth, high }) => {
      if (prop === seat || prop.z <= seat.z) return false;
      const across = Math.min(prop.x + width / 2, seat.x + SITTER_M.width / 2) - Math.max(prop.x - width / 2, seat.x - SITTER_M.width / 2), along = seat.z - Math.max(top, prop.z - depth / 2 - high * HIDES_M_PER_M);
      return across > 0 && along > 0 && (across * along) / (SITTER_M.width * (seat.z - top)) > MAY_HIDE;
    });
    return hiding ? [`${hiding.prop.asset} ${at(hiding.prop)} hides the seat ${seat.asset} ${at(seat)}`] : [];
  });
}

/** Everything that would annoy people on a generated map, in words. An empty list means the map is good. */
export function villageProblems(layout: RoomLayout): string[] {
  const problems: string[] = [], { width, depth } = layout.dimensions!;
  const solids = layout.props.flatMap((prop) => { const area = blockedArea(prop); return area ? [rect(prop.id, `${prop.asset} ${at(prop)}`, area)] : []; }), near = neighbours(solids);
  for (const item of solids) {
    if (item.left < -width / 2 || item.right > width / 2 || item.top < -depth / 2 || item.bottom > depth / 2) problems.push(`${item.name} is outside the map`);
    for (const other of near(item)) if (item.id < other.id && overlap(item, other)) problems.push(`${item.name} overlaps ${other.name}`);
  }
  for (const wall of layout.walls) {
    const flat = wall.axis === "horizontal", doors = layout.doors.filter((door) => door.wallId === wall.id);
    for (const { start, end } of roomWallSolidSegments(wall, doors)) {
      const middle = (start + end) / 2, piece = rect(wall.id, wall.id, { x: wall.x + (flat ? middle : 0), z: wall.z + (flat ? 0 : middle), width: flat ? end - start : wall.thickness, depth: flat ? wall.thickness : end - start });
      for (const other of near(piece)) if (overlap(piece, other)) problems.push(`${other.name} stands in ${wall.id}`);
    }
    for (const door of doors) {
      const way = rect(door.id, door.id, { x: wall.x + (flat ? door.offset : 0), z: wall.z + (flat ? 0 : door.offset), width: flat ? door.width : 2 * DOOR_CLEARANCE_M, depth: flat ? 2 * DOOR_CLEARANCE_M : door.width });
      for (const other of near(way)) if (overlap(way, other)) problems.push(`${other.name} blocks the doorway ${door.id}`);
    }
  }
  const reach = reachableFromSpawn(layout), inside = (zone: { x: number; z: number; width: number; depth: number }, prop: RoomLayoutProp) => Math.abs(prop.x - zone.x) <= zone.width / 2 && Math.abs(prop.z - zone.z) <= zone.depth / 2;
  const seats = layout.props.filter((prop) => artModelDef(prop.asset)?.seat !== undefined && !prop.elevation);
  for (const seat of seats) if (!roomPropSeatAnchors(seat).some((anchor) => reach(anchor.x, anchor.z, SEAT_REACH_M))) problems.push(`nobody can get to the seat ${seat.asset} ${at(seat)}`);
  for (const zone of layout.zones) {
    if (!reach(zone.x, zone.z, Math.min(zone.width, zone.depth) / 2)) problems.push(`nobody can get into ${zone.id}`);
    const own = seats.filter((seat) => inside(zone, seat)).length;
    if (zone.kind === "private" && own !== 1) problems.push(`${zone.id} has ${own} seats instead of 1`);
    if (zone.kind === "meeting" && !own) problems.push(`${zone.id} has no seat`);
  }
  if (new Set(layout.zones.map((zone) => zone.id)).size !== layout.zones.length) problems.push("two zones share an id");
  return problems;
}
