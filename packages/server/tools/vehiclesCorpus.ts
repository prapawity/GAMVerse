/** TypeScript reference answers for rotated vehicle blockers and directional exits. */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CAMPUS_WORLD, ROOM_PROP_CATALOG, isPositionWalkable, makeBlockerGrid, roomPropCollisionFootprint, type Blocker, type WorldConfig } from "@gammyverse/shared";
import { vehicleExitPosition } from "../src/offices/vehicleExitPosition.js";

const target = process.argv[2] ?? fileURLToPath(new URL("../../../rust/office-rules/tests/corpus/vehicles.txt", import.meta.url));
const lines: string[] = [];
const at = { x: 0, z: 0 };
const wallsFor = (kind: number): Blocker[] => kind === 1 ? [{ x: 1, z: 0, width: .2, depth: 8 }]
  : kind === 2 ? [{ x: -1, z: 0, width: .2, depth: 8 }, { x: 1, z: 0, width: .2, depth: 8 }]
  : kind === 3 ? [{ x: 0, z: 0, width: 40, depth: 40 }] : [];
for (const definition of ROOM_PROP_CATALOG.filter(prop => prop.vehicleId)) {
  const prop = { id: "mount", asset: definition.asset, ...at, width: definition.width, depth: definition.depth, rotation: 0, collision: true };
  const base = roomPropCollisionFootprint(prop);
  for (const rotation of [0, Math.PI / 2, Math.PI / 4, -.71]) {
    const footprint = roomPropCollisionFootprint({ ...prop, rotation });
    lines.push(["footprint", base.width, base.depth, rotation, "=", footprint.width, footprint.depth].join(" "));
    const moving = [{ ...at, ...footprint, vehiclePropId: prop.id }];
    const world: WorldConfig = { ...CAMPUS_WORLD, width: 40, depth: 40, walls: [], obstacles: [], collisionGrid: makeBlockerGrid([]),
      dynamicCollisionGrid: makeBlockerGrid(moving), spawnPoints: [] };
    for (const radius of [.25, .48]) for (const own of [false, true]) {
      const current = { ...world, playerRadius: radius, ...(own ? { excludedVehiclePropId: prop.id } : {}) };
      for (const x of [0, footprint.width / 2, footprint.width / 2 + radius - 1e-5, footprint.width / 2 + radius + 1e-5]) for (const z of [0, footprint.depth / 2 + radius / 2]) {
        lines.push(["collision", base.width, base.depth, rotation, radius, Number(own), x, z, "=", Number(isPositionWalkable({x,z}, current))].join(" "));
      }
    }
    for (const kind of [0, 1, 2, 3]) {
      const walls = wallsFor(kind);
      const exitWorld = { ...world, walls, collisionGrid: makeBlockerGrid(walls), excludedVehiclePropId: prop.id };
      const result = vehicleExitPosition(at, footprint, exitWorld, []);
      lines.push(["exit", base.width, base.depth, rotation, kind, "=", result?.x ?? "-", result?.z ?? "-"].join(" "));
    }
  }
}
writeFileSync(resolve(target), `${lines.join("\n")}\n`);
console.log(`${target}: ${lines.length} vehicle answers`);
