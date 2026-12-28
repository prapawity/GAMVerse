import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { canWalkAway, isPositionWalkable, movePlayer, resolvePlayerFacing, zoneAtWithExitMargin, type Blocker, type RoomLayoutZone } from "./index.js";
import { CORPUS_FILE, worldOf } from "../tools/rulesCorpus.js";

const TOLERANCE = 1e-12; // atan2 may differ in the last digit between engines.

/** The Rust server is tested against this file, so a changed rule must change the file too: pnpm --filter @gammyverse/shared rules:corpus */
test("the movement rules still give the answers that the Rust rules are tested against", () => {
  const scene = { width: 0, depth: 0, fixed: [] as Blocker[], moving: [] as Blocker[], access: [] as Blocker[], zones: [] as RoomLayoutZone[] };
  const worlds = new Map<string, ReturnType<typeof worldOf>>(), asked = { stand: 0, move: 0, face: 0, voice: 0, arrival: 0 };
  let blocked = 0;
  const world = (radius: string, speed: string, own: string) => {
    const key = `${radius} ${speed} ${own}`, known = worlds.get(key) ?? worldOf(scene, Number(radius), Number(speed), own === "-" ? undefined : own);
    worlds.set(key, known); return known;
  };
  for (const line of readFileSync(CORPUS_FILE, "utf8").trimEnd().split("\n")) {
    const [kind, ...f] = line.split(" ") as [string, ...string[]], n = f.map(Number);
    if (kind === "world") { scene.width = n[0]!; scene.depth = n[1]!; }
    else if (kind === "fixed" || kind === "moving" || kind === "access") scene[kind].push({ x: n[0]!, z: n[1]!, width: n[2]!, depth: n[3]!, ...(f[4] !== "-" && { playerClearanceRadius: n[4] }), ...(f[5] !== "-" && { edgeClearanceM: n[5] }), ...(f[6] !== "-" && { vehiclePropId: f[6] }) });
    else if (kind === "zone") scene.zones.push({ id: f[0]!, name: "", kind: "meeting", x: n[1]!, z: n[2]!, width: n[3]!, depth: n[4]! } as RoomLayoutZone);
    else if (kind === "arrival") { assert.equal(Number(canWalkAway({ x: n[2]!, z: n[3]! }, world(f[0]!, "0", f[1]!))), n[5], line); asked.arrival += 1; }
    else if (kind === "stand") { assert.equal(Number(isPositionWalkable({ x: n[2]!, z: n[3]! }, world(f[0]!, "0", f[1]!))), n[5], line); asked.stand += 1; blocked += Number(n[5] === 0); }
    else if (kind === "move") { assert.deepEqual(movePlayer({ x: n[3]!, z: n[4]! }, { x: n[5]!, z: n[6]! }, n[7]!, world(f[0]!, f[1]!, f[2]!)), { x: n[9], z: n[10] }, line); asked.move += 1; }
    else if (kind === "face") { const turned = resolvePlayerFacing({ input: { x: n[0]!, z: n[1]!, ...(f[2] !== "-" && { facingYaw: n[2] }) }, seated: f[3] === "1", inVehicle: f[4] === "1", currentRotation: n[5]! }); assert.ok(Math.abs(turned - n[7]!) <= TOLERANCE, line); asked.face += 1; }
    else if (kind === "voice") { assert.equal(zoneAtWithExitMargin({ x: n[0]!, z: n[1]! }, scene.zones, f[2] === "-" ? null : f[2])?.id ?? "-", f[4], line); asked.voice += 1; }
    else assert.fail(`unknown line: ${line}`);
  }
  assert.ok(scene.fixed.length > 50 && scene.fixed.some(blocker => blocker.edgeClearanceM !== undefined), "walls, furniture and water stand in the way");
  assert.ok(blocked > asked.stand / 10 && blocked < asked.stand * 0.9, `${blocked} of ${asked.stand} places are blocked`);
  for (const [kind, count] of Object.entries(asked)) assert.ok(count > 0, `${kind} is asked`);
});

test("finished terrain samples retain the TypeScript ground heights", async () => {
  const { groundHeight } = await import("./surfaces/groundPlan.js");
  const { finishGround } = await import("./finishedGround.js");
  const corpus = JSON.parse(readFileSync(new URL("../../../rust/office-rules/tests/corpus/ground.json", import.meta.url), "utf8")) as {
    layout: Parameters<typeof groundHeight>[0] & Parameters<typeof finishGround>[0]; ground: ReturnType<typeof finishGround>;
    samples: { x: number; z: number; height: number }[];
  }[];
  for (const scene of corpus) {
    assert.deepEqual(finishGround(scene.layout), scene.ground);
    const height = groundHeight(scene.layout);
    for (const sample of scene.samples) assert.equal(height(sample.x, sample.z), sample.height);
  }
});
