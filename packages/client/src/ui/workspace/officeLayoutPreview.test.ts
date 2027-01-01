import assert from "node:assert/strict";
import test from "node:test";
import { newOfficeMap } from "./newOfficeMap";
import { villagePathPreview } from "../../villagePathPreview";
import { officeLayoutPreview } from "./officeLayoutPreview";

test("sports preview uses the saved court bounds and rotation and omits ordinary furniture", () => {
  const layout = newOfficeMap({ kind: "village", people: 7, teamNames: ["One"], seed: 3, language: "en" });
  const court = layout.props.find(prop => prop.asset === "activity-tennis")!;
  court.rotation = Math.PI / 2;
  const preview = officeLayoutPreview(layout);
  assert.equal(preview.sports.length, 9);
  const rect = preview.sports.find(sport => sport.id === court.id)!;
  assert.deepEqual([rect.x, rect.z, rect.width, rect.depth, rect.rotationDeg], [court.x - court.width / 2, court.z - court.depth / 2, court.width, court.depth, -90]);
});

test("the preview uses actual paired house floors and real meeting capacities, with all ten numbers", () => {
  const layout = newOfficeMap({ kind: "village", people: 140, teamNames: Array.from({ length: 10 }, (_, i) => `Team ${i + 1}`), seed: 7, language: "en" });
  const preview = officeLayoutPreview(layout);
  assert.equal(preview.desks, 140);
  assert.equal(preview.square, layout.zones.find(zone => zone.id === "square-1"));
  assert.equal(layout.doors.filter(door => /^team-\d+-meeting-door$/.test(door.id)).length, 10);
  assert.ok(preview.paths.some(path => path.id.startsWith("ground-")));
  assert.ok(!preview.paths.some(path => path.id.startsWith("beach-") || /^team-\d+-rug/.test(path.id)));
  for (const path of preview.paths) {
    const floor = layout.floors!.find(floor => floor.id === path.id)!;
    assert.equal(path.x, Math.max(-preview.width / 2, floor.x - floor.width / 2));
    assert.equal(path.z, Math.max(-preview.depth / 2, floor.z - floor.depth / 2));
    assert.ok(path.width > 0 && path.x + path.width <= preview.width / 2);
    assert.ok(path.depth > 0 && path.z + path.depth <= preview.depth / 2);
  }
  assert.equal(preview.meetingRooms, 10);
  assert.deepEqual(preview.teams.map(team => [team.number, team.desks, team.seats]), Array.from({ length: 10 }, (_, i) => [String(i + 1).padStart(2, "0"), 14, 14]));
  for (const rect of preview.rectangles) {
    const floor = layout.floors!.find(floor => floor.id === rect.id)!;
    assert.deepEqual([rect.x, rect.z, rect.width, rect.depth], [floor.x - floor.width / 2, floor.z - floor.depth / 2, floor.width, floor.depth]);
  }
  assert.equal(new Set(preview.rectangles.filter(rect => rect.kind === "meeting").map(rect => rect.team)).size, 10);
});

test("the overview clips roads at the village edge and omits extensions entirely outside", () => {
  const road = { look: "paving", width: 24, depth: 2, z: 0 } as const;
  const paths = villagePathPreview({ dimensions: { width: 160, depth: 170 }, floors: [
    { ...road, id: "ground-1", x: -75 }, { ...road, id: "ground-2", x: 75 }, { ...road, id: "ground-3", x: 100 },
  ] });
  assert.deepEqual(paths.map(path => [path.x, path.z, path.width, path.depth]), [[-80, -1, 17, 2], [63, -1, 17, 2]]);
});

test("paired previews keep saved team numbers when floors are reordered or a house is removed", () => {
  const layout = newOfficeMap({ kind: "village", people: 42, teamNames: ["One", "Two", "Three"], seed: 7, language: "en" });
  const reordered = { ...layout, floors: [...layout.floors!].reverse() };
  const preview = officeLayoutPreview(reordered);
  assert.deepEqual(preview.teams.map(team => [team.id, team.number]), [["team-1", "01"], ["team-2", "02"], ["team-3", "03"]]);
  const removed = officeLayoutPreview({ ...reordered, floors: reordered.floors.filter(floor => !floor.id.startsWith("team-2-")) });
  assert.deepEqual(removed.teams.map(team => [team.id, team.number]), [["team-1", "01"], ["team-3", "03"]]);
  assert.deepEqual([...new Set(removed.rectangles.map(rectangle => rectangle.team))].sort(), ["01", "03"]);
});
