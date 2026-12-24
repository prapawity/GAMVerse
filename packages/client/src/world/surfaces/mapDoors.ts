import type { RoomLayout } from "@gammyverse/shared";
import { doorRoom, doorShouldOpen, roomOccupied } from "../doorOccupancy";

const TRIGGER_RADIUS_M = 1.65;
const HOLD_OPEN_MS = 700;
const OPEN_RATE_PER_S = 8, CLOSE_RATE_PER_S = 5;
const SETTLED = 0.002;

type Point = { x: number; z: number };
type MovingDoor = { id: string; x: number; z: number; room: ReturnType<typeof doorRoom>; openUntilMs: number; progress: number };

/** Opens doors for people who come near. Every browser works this out alone, so doors need no messages. */
export class MapDoors {
  private readonly doors: MovingDoor[];

  constructor(layout: Pick<RoomLayout, "doors" | "walls" | "zones">) {
    const walls = new Map(layout.walls.map((wall) => [wall.id, wall]));
    this.doors = layout.doors.flatMap((door): MovingDoor[] => {
      const wall = walls.get(door.wallId);
      if (!wall || door.kind === "opening") return [];
      return [{ id: door.id, x: wall.x + (wall.axis === "horizontal" ? door.offset : 0), z: wall.z + (wall.axis === "vertical" ? door.offset : 0), room: doorRoom(door.id, layout.zones), openUntilMs: 0, progress: 0 }];
    });
  }

  /** Calls `move` for every door whose leaves moved since the last call. */
  update(people: Iterable<Point>, nowMs: number, deltaS: number, move: (doorId: string, progress: number) => void): void {
    if (!this.doors.length) return;
    const points = [...people];
    for (const door of this.doors) {
      const nearby = points.some((person) => (person.x - door.x) ** 2 + (person.z - door.z) ** 2 < TRIGGER_RADIUS_M ** 2);
      if (nearby) door.openUntilMs = nowMs + HOLD_OPEN_MS;
      const open = doorShouldOpen(nearby, nowMs < door.openUntilMs, roomOccupied(door.room, points)), target = open ? 1 : 0;
      if (door.progress === target) continue;
      door.progress += (target - door.progress) * (1 - Math.exp(-deltaS * (open ? OPEN_RATE_PER_S : CLOSE_RATE_PER_S)));
      if (Math.abs(target - door.progress) < SETTLED) door.progress = target;
      move(door.id, door.progress);
    }
  }
}
