/**
 * Questions about movement with the answers of the TypeScript rules, for the Rust rules in `rust/office-rules`.
 *
 *   pnpm --filter @gammyverse/shared rules:corpus            writes rust/office-rules/tests/corpus/rules.txt
 *   pnpm --filter @gammyverse/shared rules:corpus <file> <n> writes a whole village with n questions of each kind
 *
 * One line is one fact. Numbers are written so that they read back as the same number; "-" stands for nothing.
 */
import { finishGround } from "../src/finishedGround.js";
import { groundHeight } from "../src/surfaces/groundPlan.js";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { canWalkAway, campusWorldFromConfig, generateVillage, hasVoiceRoom, isPositionWalkable, makeBlockerGrid, movePlayer, resolvePlayerFacing, zoneAtWithExitMargin, type Blocker, type Position, type RoomLayoutZone, type WorldConfig } from "../src/index.js";

export const CORPUS_FILE = fileURLToPath(new URL("../../../rust/office-rules/tests/corpus/rules.txt", import.meta.url));
const NOTHING = "-", TICK_S = 0.05;
const WINDOW_M = 20, WINDOW_QUESTIONS = 700;
const PERSON_M = 0.25, VEHICLE_M = 0.48, OWN_VEHICLE = "cart-1";
const SPEEDS_MPS = [4, 8, 16, 60];

type Scene = { width: number; depth: number; fixed: Blocker[]; moving: Blocker[]; access: Blocker[]; zones: RoomLayoutZone[] };

/** Numbers that look random and are the same in each run. */
function numbers(seed: number) {
  let state = seed;
  const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { between: (low: number, high: number) => low + next() * (high - low), pick: <T>(from: readonly T[]): T => from[Math.floor(next() * from.length)]!, chance: (part: number) => next() < part };
}

export function worldOf(scene: Scene, radiusM: number, speedMps: number, ownVehicle?: string): WorldConfig {
  return { width: scene.width, depth: scene.depth, playerRadius: radiusM, movementSpeed: speedMps, proximityRadius: 0, voiceFullVolumeRadius: 0,
    meetingZone: { id: "", x: 0, z: 0, radius: 0, exitRadius: 0 }, spawnPoints: [], walls: [], obstacles: [], collisionGrid: makeBlockerGrid(scene.fixed),
    dynamicCollisionGrid: makeBlockerGrid(scene.moving), accessOverlay: scene.access, ...(ownVehicle ? { excludedVehiclePropId: ownVehicle } : {}) };
}

function villageScene(teamCount: number, peoplePerTeam: number, windowM: number, random: ReturnType<typeof numbers>): { scene: Scene; middle: Position } {
  const { layout } = generateVillage({ teamCount, peoplePerTeam }), world = campusWorldFromConfig({ version: 1, layout });
  const middle = layout.spawnPoint ?? { x: 0, z: 0 };
  const near = (thing: { x: number; z: number; width: number; depth: number }) => Math.abs(thing.x - middle.x) - thing.width / 2 < windowM && Math.abs(thing.z - middle.z) - thing.depth / 2 < windowM;
  const place = () => ({ x: middle.x + random.between(-windowM, windowM), z: middle.z + random.between(-windowM, windowM) });
  const zones = layout.zones.filter(zone => hasVoiceRoom(zone) && near(zone));
  return { middle, scene: { width: world.width, depth: world.depth, fixed: [...world.walls, ...world.obstacles].filter(near), zones,
    // The first one is the mover's own vehicle.
    moving: Array.from({ length: 12 }, (_, i) => ({ ...place(), width: 1.4, depth: 2.2, vehiclePropId: `cart-${i + 1}` })),
    access: zones.slice(0, 2).map(({ x, z, width, depth }) => ({ x, z, width, depth })) } };
}

/** One world and its questions. Walks go on from where the last step ended, so that they come to lie against walls. */
export function writeCorpus(options: { teamCount: number; peoplePerTeam: number; windowM: number; questions: number; seed: number }): string {
  const random = numbers(options.seed), { scene, middle } = villageScene(options.teamCount, options.peoplePerTeam, options.windowM, random);
  const lines = [`world ${scene.width} ${scene.depth}`];
  for (const kind of ["fixed", "moving", "access"] as const) for (const b of scene[kind])
    lines.push([kind, b.x, b.z, b.width, b.depth, b.playerClearanceRadius ?? NOTHING, b.edgeClearanceM ?? NOTHING, b.vehiclePropId ?? NOTHING].join(" "));
  for (const zone of scene.zones) lines.push(["zone", zone.id, zone.x, zone.z, zone.width, zone.depth].join(" "));

  const worlds = SPEEDS_MPS.flatMap(speed => [{ radius: PERSON_M, speed, own: undefined }, { radius: VEHICLE_M, speed, own: OWN_VEHICLE }]).map(mover => ({ ...mover, world: worldOf(scene, mover.radius, mover.speed, mover.own) }));
  const reach = options.windowM, place = (): Position => random.chance(0.1) ? beside(scene.moving[0]!) : random.chance(0.4) && scene.fixed.length ? beside(random.pick(scene.fixed)) : { x: middle.x + random.between(-reach, reach), z: middle.z + random.between(-reach, reach) };
  const beside = (b: Blocker): Position => ({ x: b.x + random.pick([-1, 1]) * (b.width / 2 + random.between(-0.1, 0.6)), z: b.z + random.pick([-1, 1]) * (b.depth / 2 + random.between(-0.1, 0.6)) });
  const edge = (): Position => ({ x: random.pick([-1, 1]) * (scene.width / 2 - random.between(0, 0.5)), z: random.between(-0.5, 0.5) * scene.depth });
  const intent = () => random.chance(0.3) ? { x: random.pick([-1, 0, 1]), z: random.pick([-1, 0, 1]) } : { x: random.between(-1, 1), z: random.between(-1, 1) };

  for (let i = 0; i < options.questions; i += 1) {
    const mover = random.pick(worlds), at = random.chance(0.05) ? edge() : place();
    lines.push(["stand", mover.radius, mover.own ?? NOTHING, at.x, at.z, "=", Number(isPositionWalkable(at, mover.world))].join(" "));
  }
  let from = place(), going = intent(), left = 0, mover = worlds[0]!;
  for (let i = 0; i < options.questions; i += 1) {
    if (left === 0) { mover = random.pick(worlds); from = random.chance(0.05) ? edge() : place(); going = intent(); left = 8; }
    const delta = random.chance(0.8) ? TICK_S : random.between(0.001, 0.4), to = movePlayer(from, going, delta, mover.world);
    lines.push(["move", mover.radius, mover.speed, mover.own ?? NOTHING, from.x, from.z, going.x, going.z, delta, "=", to.x, to.z].join(" "));
    from = to; left -= 1;
  }
  for (let i = 0; i < options.questions; i += 1) {
    const input = { ...intent(), ...(random.chance(0.5) ? { facingYaw: random.between(-20, 20) } : {}) }, seated = random.chance(0.1), inVehicle = random.chance(0.3), currentRotation = random.between(-Math.PI, Math.PI);
    lines.push(["face", input.x, input.z, input.facingYaw ?? NOTHING, Number(seated), Number(inVehicle), currentRotation, "=", resolvePlayerFacing({ input, seated, inVehicle, currentRotation })].join(" "));
  }
  for (let i = 0; i < options.questions && scene.zones.length; i += 1) {
    const at = random.chance(0.8) ? beside(random.pick(scene.zones)) : place(), before = random.chance(0.6) ? random.pick(scene.zones).id : null;
    lines.push(["voice", at.x, at.z, before ?? NOTHING, "=", zoneAtWithExitMargin(at, scene.zones, before)?.id ?? NOTHING].join(" "));
  }
  for (let i = 0; i < 32; i += 1) {
    const mover = random.pick(worlds), at = place();
    lines.push(["arrival", mover.radius, mover.own ?? NOTHING, at.x, at.z, "=", Number(canWalkAway(at, mover.world))].join(" "));
  }
  return `${lines.join("\n")}\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, questions] = process.argv.slice(2);
  const text = file ? writeCorpus({ teamCount: 10, peoplePerTeam: 10, windowM: 400, questions: Number(questions ?? 100_000), seed: 11 })
    : writeCorpus({ teamCount: 1, peoplePerTeam: 5, windowM: WINDOW_M, questions: WINDOW_QUESTIONS, seed: 7 });
  const target = file ? resolve(file) : CORPUS_FILE;
  mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, text);
  if (!file) {
    // Run the server reference in its own package. Shared never imports server code.
    const server = fileURLToPath(new URL("../../server/", import.meta.url));
    execFileSync(process.execPath, ["--import", "tsx", "tools/routesCorpus.ts", resolve(dirname(target), "routes.txt")], { cwd: server, stdio: "inherit" });
    execFileSync(process.execPath, ["--import", "tsx", "tools/vehiclesCorpus.ts", resolve(dirname(target), "vehicles.txt")], { cwd: server, stdio: "inherit" });
    execFileSync(process.execPath, ["--import", "tsx", "tools/meetingsCorpus.ts", resolve(dirname(target), "../../../office-server/tests/meetings.json")], { cwd: server, stdio: "inherit" });
    for (const reference of ["tools/chatCorpus.ts", "tools/operationsCorpus.ts", "../../rust/office-server/tests/spotlight.mjs", "../../rust/office-server/tests/signals.mjs", "tools/mapCorpus.ts", "tools/proximityCorpus.ts", "tools/privateAccessCorpus.ts", "../../rust/office-server/tests/media-jwt.mjs"]) {
      execFileSync(process.execPath, ["--import", "tsx", reference], { cwd: server, stdio: "inherit" });
    }
    const scenes = writeGroundCorpus().map(({ layout, ground, samples }) => {
      const rows = samples.map(sample => JSON.stringify(sample)).join(",\n");
      return `{"layout":${JSON.stringify(layout)},"ground":${JSON.stringify(ground)},"samples":[\n${rows}\n]}`;
    });
    writeFileSync(resolve(dirname(target), "ground.json"), `[\n${scenes.join(",\n")}\n]\n`);
  }
  console.log(`${target}: ${text.split("\n").length - 1} lines`);
}

/** Finished height levels and exact samples exercise terrain used when leaving ghost mode. */
export function writeGroundCorpus() {
  const layouts = [
    { version: 1 as const, ground: { look: "grass" as const }, dimensions: { width: 60, depth: 60 }, walls: [], doors: [], zones: [], props: [], floors: [
      { id: "hill", x: 0, z: 0, width: 16, depth: 14, look: "grass" as const, rise: 2 },
      { id: "steps", x: 0, z: 10, width: 4, depth: 8, look: "grass" as const, rise: 2, steps: "north" as const },
      { id: "pond", x: 15, z: 0, width: 8, depth: 8, look: "water" as const, shape: "round" as const },
    ] },
  ];
  return layouts.map(layout => {
    const ground = finishGround(layout), height = groundHeight(layout);
    const samples = Array.from({ length: 400 }, (_, i) => {
      const x = -10 + (i % 20) * 1.5, z = -10 + Math.floor(i / 20) * 1.5;
      return { x, z, height: height(x, z) };
    });
    return { layout, ground, samples };
  });
}
