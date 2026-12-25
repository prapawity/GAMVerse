import assert from "node:assert/strict";
import test from "node:test";
import { MAP_LIMITS } from "../mapLimits.js";
import { readRoomLayout } from "../roomLayout.js";
import { generateVillage } from "./generateVillage.js";
import { planVillage, type VillagePlan } from "./villagePlan.js";
import { villageProblems } from "./villageRules.js";

/** Teams and people per team, from one person to a company of two hundred. */
const SIZES = [[1, 1], [1, 5], [2, 5], [3, 2], [5, 5], [5, 10], [10, 10], [7, 14], [12, 16], [20, 10]] as const;

for (const [teamCount, peoplePerTeam] of SIZES) {
  test(`a village for ${teamCount} teams of ${peoplePerTeam}: everybody has a desk and can walk everywhere`, () => {
    const { layout, issues } = generateVillage({ teamCount, peoplePerTeam });
    assert.deepEqual([...issues, ...villageProblems(layout)], []);
    assert.equal(layout.zones.filter((zone) => zone.kind === "private").length, teamCount * peoplePerTeam);
    assert.ok(layout.zones.some((zone) => zone.kind === "meeting" && !zone.id.startsWith("team-")), "a meeting room for all");
    for (const kind of ["props", "zones", "walls", "doors", "floors"] as const) assert.ok(layout[kind]!.length <= MAP_LIMITS[kind], `${layout[kind]!.length} ${kind}`);
  });
}

test("the same company always gets the same village, and saving keeps every piece of it", () => {
  const inputs = { teamCount: 4, peoplePerTeam: 6, teamNames: ["ออกแบบ", "Sales"], seed: 3 }, { layout } = generateVillage(inputs);
  assert.deepEqual(generateVillage(inputs).layout, layout);
  const stored = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
  for (const part of ["props", "zones", "walls", "doors", "floors"] as const) assert.equal(stored[part]!.length, layout[part]!.length, part);
  assert.deepEqual(stored.floors, layout.floors);
  assert.ok(layout.zones.some((zone) => zone.id === "team-1-office-1" && zone.name.startsWith("ออกแบบ")), "desks keep the ids that claimed desks are stored under");
});

test("the rules notice bad maps", () => {
  const { layout } = generateVillage({ teamCount: 1, peoplePerTeam: 5 }), chair = layout.props.find((prop) => prop.asset.startsWith("gv-chair-task"))!, desk = layout.props.find((prop) => prop.asset.startsWith("gv-desk"))!;
  const problems = (change: Partial<typeof layout>) => villageProblems({ ...layout, ...change }).join("\n");
  assert.match(problems({ props: [...layout.props, { ...desk, id: "twin", x: desk.x + 0.5 }] }), /overlaps/);
  assert.match(problems({ props: layout.props.filter((prop) => prop !== chair) }), /has 0 seats instead of 1/);
  assert.match(problems({ doors: [] }), /nobody can get into team-1-office-1/);
  const door = layout.doors.find((item) => item.id.startsWith("team-1"))!, wall = layout.walls.find((item) => item.id === door.wallId)!;
  assert.match(problems({ props: [...layout.props, { ...desk, id: "plug", x: wall.x + door.offset, z: wall.z + 0.6 }] }), /blocks the doorway/);
});

/** Widths of shared buildings, about as many as a company of this size gets. */
const planFor = (teamCount: number, peoplePerTeam: number, shared: number): VillagePlan => planVillage({ teamCount, peoplePerTeam, sharedWidths: Array.from({ length: shared }, (_, i) => 16 + (i * 5) % 9) });
/** Metres from the arrival point to the front of the farthest team house, walking in eight directions. */
const farthestHouse = ({ lots, spawn }: VillagePlan): number => Math.max(...lots.filter(({ kind }) => kind === "team").map(({ area }) => {
  const across = Math.abs(area.x - spawn.x), along = Math.abs(area.z + area.depth / 2 - spawn.z);
  return Math.max(across, along) + Math.min(across, along) * (Math.SQRT2 - 1);
}));

test("a plan is made fast, is always the same and keeps walks short", () => {
  const MOST_MS = 50, MOST_WALK_M = 80;
  const times = Array.from({ length: 5 }, () => { const start = performance.now(); planFor(20, 10, 11); return performance.now() - start; });
  assert.ok(Math.min(...times) < MOST_MS, `planning took ${Math.min(...times).toFixed(1)} ms`);
  assert.deepEqual(planFor(20, 10, 11), planFor(20, 10, 11));
  for (const [teams, people, shared] of [[5, 10, 4], [10, 10, 6], [7, 14, 6]] as const) { const metres = farthestHouse(planFor(teams, people, shared)); assert.ok(metres <= MOST_WALK_M, `${teams} x ${people}: ${metres.toFixed(0)} m`); }
});

test("small companies get a small village", () => {
  const MOST_M = { width: 64, depth: 90 };
  for (const [teams, people] of [[1, 1], [1, 5], [2, 5], [3, 2]] as const) { const { width, depth } = generateVillage({ teamCount: teams, peoplePerTeam: people }).layout.dimensions!; assert.ok(width <= MOST_M.width && depth <= MOST_M.depth, `${teams} x ${people}: ${width} x ${depth} m`); }
});

test("the wood gets thinner before a map holds too many objects", () => {
  const { layout } = generateVillage({ teamCount: 30, peoplePerTeam: 10 });
  assert.ok(layout.props.length <= MAP_LIMITS.props, `${layout.props.length} props`);
});

test("nothing wild grows on the paving around the arrival square", () => {
  const WILD = /^gv-(tree|bush|rocks|mushrooms|fallen-log)/, WAYS_M = 3;
  for (const [teams, people] of [[1, 5], [5, 10], [20, 10]] as const) {
    const { layout } = generateVillage({ teamCount: teams, peoplePerTeam: people }), square = layout.zones.find(({ id }) => id === "square-1")!;
    // The strips beside the square: its own beds are the work of its design.
    const wild = layout.props.filter(({ asset, x, z }) => WILD.test(asset) && Math.abs(z - square.z) < square.depth / 2 - 0.5 && Math.abs(x - square.x) > square.width / 2 + 0.2 && Math.abs(x - square.x) < square.width / 2 + WAYS_M);
    assert.deepEqual(wild.map(({ asset, x, z }) => `${asset} (${x}, ${z})`), []);
  }
});
