import { wallPieces, type RoomLayout } from "@gammyverse/shared";

// Names of people behind a wall only confuse at eye level, where every name of the map lies on one line.

type Wall = { left: number; right: number; top: number; bottom: number };
type Point = { x: number; z: number };
/** Over a wall lower than this one sees people. */
const LOOK_OVER_M = 1.3;
const REFRESH_MS = 180;

/** Walls as rectangles in map coordinates; doorways are open. */
export function sightWalls(layout: RoomLayout): Wall[] {
  return wallPieces(layout).filter((piece) => !piece.post && piece.height > LOOK_OVER_M).map((piece) => {
    const halfX = (piece.axis === "horizontal" ? piece.length : piece.thickness) / 2, halfZ = (piece.axis === "horizontal" ? piece.thickness : piece.length) / 2;
    return { left: piece.x - halfX, right: piece.x + halfX, top: piece.z - halfZ, bottom: piece.z + halfZ };
  });
}

/** Whether the straight way from `a` to `b` goes through a wall. */
export function crossesWall(a: Point, b: Point, walls: readonly Wall[]): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  return walls.some((wall) => {
    let from = 0, to = 1;
    for (const [start, way, low, high] of [[a.x, dx, wall.left, wall.right], [a.z, dz, wall.top, wall.bottom]] as const) {
      if (Math.abs(way) < 1e-9) { if (start < low || start > high) return false; continue; }
      const one = (low - start) / way, two = (high - start) / way;
      from = Math.max(from, Math.min(one, two)); to = Math.min(to, Math.max(one, two));
      if (from > to) return false;
    }
    return true;
  });
}

/** Remembers for a moment who is behind a wall: people walk slowly, frames come fast. */
export class SightLines {
  private readonly walls: Wall[];
  private readonly known = new Map<string, { hidden: boolean; untilMs: number }>();
  constructor(layout: RoomLayout) { this.walls = sightWalls(layout); }

  hidden(id: string, eye: Point, person: Point, nowMs: number): boolean {
    const known = this.known.get(id);
    if (known && known.untilMs > nowMs) return known.hidden;
    const hidden = crossesWall(eye, person, this.walls);
    // Spread over the frames, so that not everybody is looked up in the same one.
    this.known.set(id, { hidden, untilMs: nowMs + REFRESH_MS + (this.known.size % 8) * 10 });
    return hidden;
  }
  forget(): void { this.known.clear(); }
}
