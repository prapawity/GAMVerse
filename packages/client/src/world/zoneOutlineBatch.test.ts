import assert from "node:assert/strict";
import { test } from "node:test";
import { FLOOR_LOOKS, groundHeight, type RoomLayout } from "@gammyverse/shared";
import { highestGround } from "./surfaces/highestGround";
import { createZoneOutlineBatch } from "./zoneOutlineBatch";

test("all zone outlines are one line batch, four edges per zone", () => {
  const lines = createZoneOutlineBatch([{ x: 0, z: 0, width: 4, depth: 2, color: "#ff0000" }, { x: 10, z: 0, width: 4, depth: 2, color: "#00ff00" }], () => 0);
  assert.equal(lines.geometry.getAttribute("position").count, 16);
});

test("the border of a room lies above its floor, on a hill as well as on a carpet", () => {
  const room = { x: 0, z: 0, width: 6, depth: 4, color: "#ff0000" };
  for (const floor of [{ look: "plush" }, { look: "deck" }, { look: "grass", rise: 1 }, { look: "slabs", rise: 1, steps: "north" }, { look: "slabs", rise: 0.8, shape: "round" }]) {
    const layout = { version: 1, dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, floors: [{ id: "floor", x: 0, z: 0, width: 6, depth: 4, ...floor }], props: [], zones: [], walls: [], doors: [] } as RoomLayout;
    const heightAt = groundHeight(layout), at = createZoneOutlineBatch([room], highestGround(layout, heightAt)).geometry.getAttribute("position");
    for (let i = 0; i < at.count; i += 2) for (let share = 0.02; share < 1; share += 0.02) {
      const [x, z] = [at.getX(i) + share * (at.getX(i + 1) - at.getX(i)), at.getZ(i) + share * (at.getZ(i + 1) - at.getZ(i))], ground = Math.max(heightAt(x, z), heightAt(x * 0.98, z * 0.98));
      assert.ok(at.getY(i) > ground + 0.02, `${JSON.stringify(floor)}: the line is at ${at.getY(i)} m and the ground at ${ground} m`);
      assert.ok(at.getY(i) < (floor.rise ?? 0) + FLOOR_LOOKS[floor.look as "deck"].relief / 32 + 0.05, "and not high above it");
    }
  }
});
