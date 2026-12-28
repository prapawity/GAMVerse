/** Normalize only the random room ids. Each step checks both the audience a
 * publisher can reach and continuity of the larger, transitive voice group. */
import { writeFileSync } from "node:fs";
import { ProximityGroups } from "../src/offices/proximityGroups.js";
import { proximityNeighbors, voiceAudienceNeighbors } from "../src/offices/proximityNeighbors.js";
const radius = 10;
let previous = new Map<string, Set<string>>();
let audience = new Map<string, Set<string>>();
let serial = 0;
const groups = new ProximityGroups(() => String(++serial));
const observed = new Map<string, number>();
const samples: unknown[] = [];
function sample(now: number, xs: (number | null)[], rooms: Record<number, number> = {}) {
  const points = xs.flatMap((x, i) => x === null ? [] : [{ serial: i, x, z: 0, indoor: rooms[i] ?? null }]);
  const indoor = new Map(points.flatMap(p => p.indoor == null ? [] : [[String(p.serial), p.indoor] as const]));
  const outside = points.filter(p => p.indoor === null).map(p => [String(p.serial), p] as const);
  const { neighbors } = proximityNeighbors(outside, previous, radius);
  previous = neighbors;
  groups.update(neighbors, now, indoor);
  audience = voiceAudienceNeighbors(neighbors, indoor, audience);
  const expected = points.map(p => {
    const id = String(p.serial), group = groups.get(id);
    if (group && !observed.has(group)) observed.set(group, observed.size + 1);
    return { peers: [...audience.get(id) ?? []].map(Number).sort((a,b) => a-b), group: group ? observed.get(group) : null };
  });
  samples.push({ now, points, expected });
}
sample(0, [0, 10, 31, 38]);
sample(100, [0, 10.5, 31, 38, 16]);
sample(999, [0, 10.5, 31, 38, 16]);
sample(1100, [0, 10.5, 31, 38, 16]);
sample(1150, [0, 10.5, 26, 34, 16]);
sample(4149, [0, 10.5, 26, 34, 16]);
sample(4150, [0, 10.5, 26, 34, 16]);
sample(4200, [0, 10.501, 26, 34, 16]);
sample(4250, [0, 5, 26, 34, 8], { 0: 2, 1: 2, 2: -1, 3: -1 });
sample(4300, [0, 5, 26, 34, 8], { 0: 3, 1: 3, 2: -1, 3: 0 });
sample(4350, [null, 5, 26, 34, 8]);
sample(4400, []);
for (let step = 0; step < 100; step++) {
  sample(5000 + step * 500, Array.from({ length: 9 }, (_, i) =>
    (step + 7 * i) % 19 === 0 ? null : Math.round(Math.sin((step + i * 2) / 9) * 40)));
}
writeFileSync(new URL("../../../rust/office-server/tests/proximity.json", import.meta.url),
  "[\n" + samples.map(sample => JSON.stringify(sample)).join(",\n") + "\n]\n");
