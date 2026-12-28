/** TypeScript answers for office-rules, run by the shared rules:corpus command. */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  campusWorldFromConfig, generateTown, generateVillage, hasVoiceRoom, isPositionWalkable,
  makeWalkGrid, walkGridPosition, finishOfficeMap, roomPropDefinition, type RoomLayoutProp, type Blocker, type Position, type RoomLayoutZone, type WorldConfig,
} from "@gammyverse/shared";
import { farthestTalkM, searchJourney, type JourneyGoal } from "../src/offices/journeySearch.js";
import type { RouteSearchSnapshot } from "../src/offices/routeSearchProtocol.js";

type Query = { name: string; from: Position; goal: Extract<JourneyGoal, { kind: "place" | "beside" | "restroom" | "room" | "seat-in-room" }>; taken?: Position[]; occupiedSeatIds?: string[] };
type Scene = { name: string; world: WorldConfig; zones: RoomLayoutZone[]; props?: RoomLayoutProp[]; queries: Query[] };
const point = (x: number, z: number): Position => ({ x, z });
const wall = (x: number, z: number, width: number, depth: number): Blocker => ({ x, z, width, depth });
const to = (name: string, from: Position, at: Position): Query => ({ name, from, goal: { kind: "place", at } });
const beside = (name: string, from: Position, at: Position): Query => ({ name, from, goal: { kind: "beside", at }, taken: [at] });

function scene(name: string, walls: Blocker[], queries: Query[], zones: RoomLayoutZone[] = []): Scene {
  const world = campusWorldFromConfig({ version: 1, layout: {
    version: 1, dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, walls: [], doors: [], zones: [], props: [],
  } });
  return { name, world: { ...world, walls, obstacles: [], collisionGrid: undefined }, zones, queries };
}

function zone(id: string, x: number, z: number, kind: "meeting" | "restroom" = "meeting"): RoomLayoutZone {
  return { id, name: id, kind, x, z, width: 4, depth: 4, color: "#ffffff" };
}

function scenes(): Scene[] {
  const near = zone("near", 5, 0, "restroom"), far = zone("far", -12, 0, "restroom");
  const closed = (x: number) => [wall(x, -2, 4.2, .2), wall(x, 2, 4.2, .2), wall(x - 2, 0, .2, 4.2), wall(x + 2, 0, .2, 4.2)];
  const origin = point(0, 0);
  const fixtures = [
    scene("open", [], [
      to("open-ground", point(-8, 1.1), point(7.13, -3.2)),
      to("same-place", point(1, 1), point(1, 1.01)),
      to("outside", origin, point(50, 0)),
      beside("person", point(-8, 0), origin),
      beside("already-beside", point(-2, 0), origin),
      { ...to("reserved-goal", point(6, 1), origin), taken: [origin, point(1, 0)] },
    ]),
    scene("wall", [wall(0, -3, .2, 14)], [
      to("around-wall", point(-3, 2), point(3, 2)),
      to("blocked-start", origin, point(4, 0)),
      to("blocked-goal", point(-4, 0), origin),
      beside("talk-on-same-side", point(-1, 0), point(1, 0)),
    ]),
    scene("no-space", [wall(0, 0, 18, 18)], [to("no-space", point(-12, 0), origin)]),
    scene("doorway", [wall(0, -5.25, .2, 9.5), wall(0, 5.25, .2, 9.5)], [to("one-metre-door", point(-3, 2), point(3, 2))]),
    scene("corners", [wall(0, -2, .2, 8), wall(2, 2, 4, .2)], [to("two-corners", point(-3, 0), point(4, 0))]),
    scene("closed", closed(0), [to("unreachable", point(6, 0), origin), to("shut-in", origin, point(6, 0))]),
    scene("restrooms", closed(5), [
      { name: "reachable-restroom-choice", from: origin, goal: { kind: "restroom", zoneIds: [near.id, far.id] } },
    ], [near, far]),
    scene("one-restroom", closed(5), [
      { name: "enclosed-restroom", from: origin, goal: { kind: "restroom", zoneIds: [near.id] } },
    ], [near]),
    scene("foreign-room", [], [
      to("prefer-around-room", point(-8, 0), point(8, 0)), beside("person-in-room", point(-8, 0), origin),
      { name: "room-from-outdoors", from: point(-8, 0), goal: { kind: "room", zoneId: "meeting" } },
      { name: "room-with-taken-middle", from: point(-8, 0), goal: { kind: "room", zoneId: "meeting" }, taken: [origin, point(0, 1), point(-1, 0)] },
      { name: "room-from-inside", from: origin, goal: { kind: "room", zoneId: "meeting" } },
    ], [{ ...zone("meeting", 0, 0), depth: 6 }]),
  ];
  for (const [name, layout] of [
    ["village", generateVillage({ teamCount: 10, peoplePerTeam: 14, seed: 1 }).layout],
    ["town", generateTown({ teamCount: 2, peoplePerTeam: 4, seed: 4 }).layout],
  ] as const) {
    const world = campusWorldFromConfig({ version: 1, layout });
    const grid = makeWalkGrid(world);
    const free = Array.from(grid.blocked.keys()).filter(i => !grid.blocked[i]).map(i => walkGridPosition(grid, i));
    const closest = (at: Position) => free.reduce((best, p) =>
      Math.hypot(p.x - at.x, p.z - at.z) < Math.hypot(best.x - at.x, best.z - at.z) ? p : best);
    const from = closest(layout.spawnPoint!);
    if (!isPositionWalkable(from, world)) throw new Error("Invalid generated start");
    const queries: Query[] = [];
    const rooms = layout.zones.filter(hasVoiceRoom).filter((_, i) => i % 17 === 0).slice(0, 6);
    for (const [index, room] of rooms.entries()) {
      const at = closest(room);
      queries.push(to("room-" + index, from, at), beside("person-" + index, from, at),
        { name: "room-floor-" + index, from, goal: { kind: "room", zoneId: room.id } });
    }
    const mount = layout.props.find(p => p.id.startsWith("mount-stop-"));
    if (mount) queries.push(to("mount-stop-blocked-goal", from, mount));
    fixtures.push({ name, world, zones: layout.zones, queries });
  }
  const chair = roomPropDefinition("gv-chair-office-cream");
  if (!chair) throw new Error("Missing reference office chair");
  const props: RoomLayoutProp[] = [{ id: "desk-chair", asset: chair.asset, x: 0, z: 0, width: chair.width, depth: chair.depth, rotation: 0, collision: true }];
  const deskZone = { ...zone("desk",0,0), kind: "private" as const, width: 8, depth: 8 };
  const desk = scene("desk", [], [], [deskZone]);
  const config = { version: 1, layout: { version: 1, dimensions: { width:40,depth:40 }, ground: { look:"grass" }, zones:[deskZone], walls:[], doors:[], props } };
  desk.world = campusWorldFromConfig(config);
  desk.props = props;
  desk.queries = [
    { name:"own-desk-prefers-chair",from:point(-8,0),goal:{kind:"seat-in-room",zoneId:"desk"} },
    { name:"own-desk-busy-chair-uses-floor",from:point(-8,0),goal:{kind:"seat-in-room",zoneId:"desk"},occupiedSeatIds:["desk-chair::seat:0"] },
    { name:"visitor-prefers-floor",from:point(-8,0),goal:{kind:"room",zoneId:"desk"} },
  ];
  fixtures.push(desk);
  return fixtures;
}

export function writeRoutesCorpus(): string {
  const lines = [
    "# routes-v1",
    "# Exact comparisons cover grid dimensions, blocked-cell FNV32 hash, outcome, waypoint count and order.",
    "# Destination and waypoint coordinates allow 1e-9 m for floating-point rounding across engines.",
    "# Village has 10 teams of 14, seed 1. Town has 2 teams of 4, seed 4. Mount stops are ordinary blockers.",
  ];
  for (const { name, world, zones, queries, props = [] } of scenes()) {
    lines.push(["scene", name, world.width, world.depth, world.playerRadius, world.voiceFullVolumeRadius, farthestTalkM(world)].join(" "));
    for (const [kind, blockers] of [["wall", world.walls], ["obstacle", world.obstacles]] as const) {
      for (const b of blockers) lines.push([kind, b.x, b.z, b.width, b.depth, b.playerClearanceRadius ?? "-", b.edgeClearanceM ?? "-"].join(" "));
    }
    for (const z of zones.filter(z => hasVoiceRoom(z) || z.kind === "restroom")) {
      lines.push(["zone", z.id, z.kind, z.x, z.z, z.width, z.depth].join(" "));
    }
    const finished = finishOfficeMap("12345678-1234-1234-1234-123456789abc", { version:1,layout:{version:1,zones,walls:[],doors:[],props} }, {configVersion:1,propsVersion:0,desksVersion:0,layoutKind:"original"});
    for (const seat of finished.seats) {
      const halfWidth = seat.collisionWidth / 2 + seat.clearanceM + .12;
      const halfDepth = seat.collisionDepth / 2 + seat.clearanceM + .12;
      const cos = Math.cos(seat.rotation), sin = Math.sin(seat.rotation);
      const approaches = [{x:seat.localX,z:-halfDepth},{x:seat.localX,z:halfDepth},{x:-halfWidth,z:seat.localZ},{x:halfWidth,z:seat.localZ}]
        .flatMap(side => [seat.propX+side.x*cos+side.z*sin,seat.propZ-side.x*sin+side.z*cos]);
      lines.push(["seat",seat.id,seat.propX,seat.propZ,Number(seat.bed),...approaches].join(" "));
    }
    const grid = makeWalkGrid(world);
    let hash = 2166136261;
    for (const byte of grid.blocked) hash = Math.imul(hash ^ byte, 16777619) >>> 0;
    lines.push(["grid", grid.columns, grid.rows, grid.minColumn, grid.minRow, hash].join(" "));
    const snapshot: RouteSearchSnapshot = { roomId: name, revision: 1, world, seatLayout: { zones, props } };
    for (const { name, from, goal, taken = [], occupiedSeatIds = [] } of queries) {
      const args = goal.kind === "restroom" ? goal.zoneIds : goal.kind === "room" || goal.kind === "seat-in-room" ? [goal.zoneId] : [goal.at.x, goal.at.z];
      lines.push(["query", name, from.x, from.z, goal.kind, ...args].join(" "));
      for (const p of taken) lines.push(["taken", p.x, p.z].join(" "));
      for (const id of occupiedSeatIds) lines.push(["occupied",id].join(" "));
      const found = searchJourney(snapshot, world, from, { goal, taken, occupiedSeatIds });
      if (found.points === null) lines.push("result " + found.reason);
      else {
        lines.push(["result", "ok", found.destination.x, found.destination.z, found.points.length, found.propId ?? "-"].join(" "));
        for (const p of found.points) lines.push(["point", p.x, p.z].join(" "));
      }
    }
    lines.push("end");
  }
  return lines.join("\n") + "\n";
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(process.argv[2]!, writeRoutesCorpus());
}
