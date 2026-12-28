// Same seed, teams and layout as the live 140-person load check. Generate
// outside the timed section so the benchmark needs no large saved map.
import { village } from "../../../scripts/village-load-test/office.mjs";
import { campusWorldFromConfig, finishOfficeMap, makeWalkGrid, walkGridLineFree, roomPropDefinition, walkGridAround, walkGridPosition } from "../../../packages/shared/src/index.ts";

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
// Keep the original two scenarios unchanged. For mixed traffic spread
// 40 real mounts across the village on short, clear east-west stretches.
const driverGrid = makeWalkGrid({ ...world, playerRadius: 0.48 });
const tracks = [];
const drivers = 40;
const horse = roomPropDefinition("mount-horse");
for (let z = -world.depth / 2 + 5; z < world.depth / 2 - 5; z += 5) {
  for (let x = -world.width / 2 + 5; x < world.width / 2 - 5; x += 9) {
    if (!walkGridLineFree(driverGrid, { x: x - 3, z }, { x: x + 3, z })) continue;
    if (lanes.some(p => Math.abs(p.x - x) < 6 && Math.abs(p.z - z) < 3)) continue;
    if (workplaces.some(p => Math.abs(p.x - x) < 5 && Math.abs(p.z - z) < 2)) continue;
    tracks.push({ x, z });
  }
}
if (tracks.length < drivers) throw new Error("Too few clear tracks for the driving test");
const starts = Array.from({length: drivers}, (_, i) => tracks[Math.floor(i * tracks.length / drivers)]);
const mounts = starts.map(({x,z},i) => ({
  id: "driver-" + i, asset: horse.asset, x: x + 2, z, rotation: 0, width: horse.width, depth: horse.depth, collision: true,
}));
const mixed = finishOfficeMap(map.officeId, { ...config, layout: { ...layout, props: [...layout.props, ...mounts] } }, {
  configVersion: 1, desksVersion: 0, propsVersion: 0, layoutKind: "village",
});
process.stdout.write(JSON.stringify({ map, lanes, workplaces, mixed, starts }));
