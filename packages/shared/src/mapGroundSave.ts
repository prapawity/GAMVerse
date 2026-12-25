import type { RoomLayout } from "./roomLayout.js";

/** A map as it is sent to be saved. It always names its ground and floors, because a save that leaves them out keeps the stored ones. */
export const withExplicitGround = (layout: RoomLayout) => ({ ...layout, ground: layout.ground ?? null, floors: layout.floors ?? [] });

const record = (value: unknown) => (typeof value === "object" && value !== null ? value as Record<string, unknown> : null);

/**
 * A page that was opened before maps had a painted ground drops everything it does not know and sends the rest back.
 * What it does not mention stays as stored. Such a page also loses the finishes of walls, so walls it still has keep theirs.
 */
export function keepStoredGround(raw: Record<string, unknown>, stored: RoomLayout): Record<string, unknown> {
  const { ground, floors, walls } = raw, before = new Map(stored.walls.map((wall) => [wall.id, wall]));
  const isOldPage = ground === undefined && floors === undefined && Boolean(stored.ground);
  return {
    ...raw,
    ...(ground === undefined && stored.ground ? { ground: stored.ground } : {}),
    ...(floors === undefined && stored.floors ? { floors: stored.floors } : {}),
    ...(isOldPage && Array.isArray(walls) ? { walls: walls.map((item) => {
      const wall = record(item), { finish, back } = (wall && before.get(String(wall.id))) ?? {};
      return wall ? { ...(finish ? { finish } : {}), ...(back ? { back } : {}), ...wall } : item;
    }) } : {}),
  };
}
