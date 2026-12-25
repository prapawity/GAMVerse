import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage } from "../village/generateVillage.js";
import { paintGroundOverview } from "./groundPainter.js";
import { groundHeight, levelAt, planGround, type FloorPlan } from "./groundPlan.js";

const { layout } = generateVillage({ teamCount: 8, peoplePerTeam: 8 });

/** Counts how often a floor is looked at while `run` works: that does not depend on how busy the computer is. */
function looks(floors: readonly FloorPlan[], run: () => void): number {
  let count = 0;
  for (const floor of floors) { let { left } = floor; Object.defineProperty(floor, "left", { configurable: true, get: () => { count += 1; return left; }, set: (value: number) => { left = value; } }); }
  run();
  return count;
}

test("the small picture of a village looks only at the floors near each place", () => {
  const plan = planGround(layout), { width, height } = { width: 960, height: 32 };
  const count = looks(plan.floors, () => { paintGroundOverview(plan, 8, 500, 500 + height, "map"); });
  assert.ok(plan.floors.length > 300, "a village has hundreds of floors");
  assert.ok(count < width * height * 4 * 12, `${(count / (width * height * 4)).toFixed(1)} looks for each sample`);
});

test("the height of the ground is the same as that of all floors together", () => {
  const at = groundHeight(layout), plan = planGround({ ...layout, walls: [], doors: [] }), floors = plan.floors.map((floor) => ({ ...floor, bulges: false }));
  let high = 0;
  for (let i = 0; i < 20000; i += 1) {
    const px = (i * 7919) % plan.widthPx, py = (i * 104729) % plan.depthPx, level = at((px + 0.5 - plan.widthPx / 2) / 32, (py + 0.5 - plan.depthPx / 2) / 32) * 32;
    assert.equal(level, levelAt(floors, px, py), `${px}, ${py}`);
    if (level) high += 1;
  }
  assert.ok(high > 1000, `${high} places that are not flat`);
});
