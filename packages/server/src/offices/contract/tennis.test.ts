import test, { after } from "node:test";
import assert from "node:assert/strict";
import { decoration, startOfficeServer } from "./officeServer.js";
import { observe } from "./connection.js";
import type { ActivityState } from "@gammyverse/shared";

const fixture = await startOfficeServer();
after(() => fixture.stop());
for (const line of ["colyseus", "office-v1"] as const) {
  test(`${line}: tennis serves and scores for both network players`, { timeout: 30_000 }, async t => {
    const office = fixture.office(t, line);
    const blue = await office.join("blue", { x: -10, z: 7 });
    const orange = await office.join("orange", { x: -10, z: -7 });
    const original = { ...decoration };
    t.after(() => Object.assign(decoration, original));
    Object.assign(decoration, { asset: "activity-tennis", x: -10, z: 0, rotation: 0, width: 10, depth: 24, collision: false });
    await office.moveDecoration();
    const command = (player: typeof blue, action: string) => player.send("activity-command", { propId: decoration.id, action });
    command(blue, "join");
    await blue.message<ActivityState>("activity-state", state => state.activities.some(game => game.players.length === 1));
    command(orange, "join");
    await blue.message<ActivityState>("activity-state", state => state.activities.some(game => game.phase === "playing"));
    blue.send("input", { x: 0, z: 0, facingYaw: Math.PI });
    await observe("server facing", () => Math.cos(blue.person()!.rotation) < -.98 ? true : undefined);
    // Join and serve have independent intent, separated by the command interval.
    await new Promise(resolve => setTimeout(resolve, 150));
    command(blue, "hit");
    await Promise.all([blue, orange].map(player => player.message<ActivityState>("activity-state", state => state.activities.some(game => game.tennis?.rally))));
    const scores = await Promise.all([blue, orange].map(player => player.message<ActivityState>("activity-state", state => state.activities.some(game => game.tennis?.scores.blue === 1))));
    for (const snapshot of scores) {
      const game = snapshot.activities.find(game => game.propId === decoration.id)!;
      assert.equal(game.tennis?.rally, false);
      assert.deepEqual(game.tennis?.scores, { blue: 1, orange: 0 });
      assert.equal(game.tennis?.servingTeam, "blue");
    }
  });
}
