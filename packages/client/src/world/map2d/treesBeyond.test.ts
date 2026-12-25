import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage } from "@gammyverse/shared";
import { withSurroundings } from "./groundBeyond";
import { treesBeyond } from "./treesBeyond";

test("a forest at the border goes on beyond it, thinner and thinner, and stays clear of streets and rivers", () => {
  for (const [teamCount, peoplePerTeam] of [[1, 5], [8, 8]] as const) {
    const { layout } = generateVillage({ teamCount, peoplePerTeam, seed: 1 }), { width, depth } = layout.dimensions!, trees = treesBeyond(layout), away = trees.map(({ x, z }) => Math.max(Math.abs(x) - width / 2, Math.abs(z) - depth / 2));
    assert.ok(trees.length > 30 && trees.length < layout.props.length / 4, `${trees.length} trees`);
    assert.ok(away.every((metres) => metres > 0 && metres < 14), "none of them stands on the map, where it would be in the way");
    assert.ok(away.filter((metres) => metres < 7).length > away.filter((metres) => metres >= 7).length * 1.5);
    const ways = withSurroundings(layout).floors!.filter(({ look }) => ["paving", "water", "sand"].includes(look));
    assert.ok(trees.every(({ x, z }) => !ways.some((way) => Math.abs(x - way.x) < way.width / 2 && Math.abs(z - way.z) < way.depth / 2)));
    assert.equal(new Set([...trees, ...layout.props].map(({ id }) => id)).size, trees.length + layout.props.length);
    assert.equal(treesBeyond(layout), trees, "they are worked out once");
  }
  const { layout } = generateVillage({ teamCount: 1, peoplePerTeam: 5, seed: 1 });
  assert.deepEqual(treesBeyond({ ...layout, ground: undefined }), []);
});
