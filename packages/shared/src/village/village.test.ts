import assert from "node:assert/strict";
import test from "node:test";
import { MAX_OFFICE_PROPS } from "../officePropLimits.js";
import { readRoomLayout } from "../roomLayout.js";
import { MAX_MAP_FLOORS } from "../surfaces/readSurfaces.js";
import { generateVillage } from "./generateVillage.js";
import { villageProblems } from "./villageRules.js";

/** Teams and people per team, from one person to a company of two hundred. */
const SIZES = [[1, 1], [1, 5], [2, 5], [3, 2], [5, 5], [5, 10], [10, 10], [7, 14], [12, 16], [20, 10]] as const;

for (const [teamCount, peoplePerTeam] of SIZES) {
  test(`a village for ${teamCount} teams of ${peoplePerTeam}: everybody has a desk and can walk everywhere`, () => {
    const { layout, issues } = generateVillage({ teamCount, peoplePerTeam });
    assert.deepEqual([...issues, ...villageProblems(layout)], []);
    assert.equal(layout.zones.filter((zone) => zone.kind === "private").length, teamCount * peoplePerTeam);
    assert.ok(layout.zones.some((zone) => zone.kind === "meeting" && !zone.id.startsWith("team-")), "a meeting room for all");
    assert.ok(layout.props.length <= MAX_OFFICE_PROPS && layout.floors!.length <= MAX_MAP_FLOORS);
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
