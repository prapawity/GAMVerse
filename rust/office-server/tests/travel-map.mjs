// Same seed, teams and layout as the live 140-person load check. Generate
// outside the timed section so the benchmark needs no large saved map.
import { village } from "../../../scripts/village-load-test/office.mjs";
import { campusWorldFromConfig, finishOfficeMap, makeWalkGrid, walkGridAround, walkGridPosition } from "../../../packages/shared/src/index.ts";

const { layout, lanes } = village();
const config = { version: 1, layout };
const world = campusWorldFromConfig(config);
const grid = makeWalkGrid(world);
const workplaces = layout.zones.filter(z => z.kind === "private").map(zone => {
  const point = Array.from(walkGridAround(grid, zone, 6))
    .filter(i => !grid.blocked[i]).map(i => walkGridPosition(grid, i))
    .filter(p => Math.abs(p.x - zone.x) < zone.width / 2 && Math.abs(p.z - zone.z) < zone.depth / 2)
    .sort((a, b) => Math.hypot(a.x - zone.x, a.z - zone.z) - Math.hypot(b.x - zone.x, b.z - zone.z))[0];
  if (!point) throw new Error("No free floor in " + zone.id);
  return point;
});
const map = finishOfficeMap("12345678-1234-1234-1234-123456789abc", config, {
  configVersion: 1, desksVersion: 0, propsVersion: 0, layoutKind: "village",
});
process.stdout.write(JSON.stringify({ map, lanes, workplaces }));
