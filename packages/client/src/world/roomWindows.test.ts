import assert from "node:assert/strict";
import { test } from "node:test";
import { createCampusOfficeDraft, type RoomLayoutZone } from "@gammyverse/shared";
import { roomWallHasWindow, wallBacksOntoRoom } from "./roomWindows";

const zone = (id: string, x: number, z: number): RoomLayoutZone => ({ id, name: id, kind: "private", x, z, width: 4, depth: 4, color: "#fff" });
const wall = (id: string, axis: "horizontal" | "vertical", x: number, z: number) => ({ id, axis, x, z, length: 4, thickness: 0.18, height: 2.5 });

test("a wall backs onto a room only when another room sits right behind it", () => {
  const a = zone("a", 0, 0), b = zone("b", 4, 0);
  assert.equal(wallBacksOntoRoom(wall("a-wall-e", "vertical", 1.91, 0), a, [a, b]), true);
  assert.equal(wallBacksOntoRoom(wall("a-wall-w", "vertical", -1.91, 0), a, [a, b]), false);
  assert.equal(wallBacksOntoRoom(wall("a-wall-n", "horizontal", 0, -1.91), a, [a, b]), false);
});

test("shared walls stay solid, entrance walls are glazed, and free walls vary between rooms", () => {
  const a = zone("a", 0, 0), b = zone("b", 4, 0);
  const doors = [{ id: "d", wallId: "a-wall-s", offset: 0, width: 1 }];
  assert.equal(roomWallHasWindow(wall("a-wall-e", "vertical", 1.91, 0), a, [a, b], doors), false);
  assert.equal(roomWallHasWindow(wall("a-wall-s", "horizontal", 0, 1.91), a, [a, b], doors), true);
  const { layout } = createCampusOfficeDraft({ totalPeople: 60, peoplePerTeam: 6, teamCount: 10, seed: 3 }, "empty");
  const patterns = new Set<string>();
  let sideWindows = 0;
  for (const room of layout.zones.filter((z) => z.kind === "private")) {
    const walls = layout.walls.filter((w) => w.id.startsWith(`${room.id}-wall-`));
    const glazed = walls.map((w) => roomWallHasWindow(w, room, layout.zones, layout.doors));
    patterns.add(glazed.map(Number).join(""));
    sideWindows += walls.filter((w, i) => glazed[i] && !layout.doors.some((d) => d.wallId === w.id)).length;
  }
  assert.ok(patterns.size > 1, "rooms do not all share one window pattern");
  assert.ok(sideWindows > 0, "some rooms get a window on a wall other than the entrance");
});
