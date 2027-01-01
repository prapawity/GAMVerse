import assert from "node:assert/strict";
import test, { after } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import {
  BASKETBALL_COURT_DEPTH_M, BASKETBALL_COURT_WIDTH_M,
  type ActivityCommand, type ActivityState, type BasketballState,
} from "@gammyverse/shared";
import type { Connection } from "./connection.js";
import { decoration, startOfficeServer } from "./officeServer.js";

const fixture = await startOfficeServer();
after(() => fixture.stop());
const COURT_X_M = -10;
const COMMAND_GAP_MS = 180;
const positions = [[0, 0], [0, -1.1], [4, 4], [-4, -4], [4, -4], [-4, 4]] as const;

function send(player: Connection, action: ActivityCommand["action"]) {
  player.send("activity-command", {
    propId: decoration.id, action,
    ...(action === "release" ? { yawRad: Math.PI, elevationRad: Math.PI / 3 } : {}),
  });
}

function allSee(players: Connection[], matches: (game: BasketballState) => boolean) {
  return Promise.all(players.map(player => player.message<ActivityState>("activity-state", snapshot =>
    snapshot.activities.some(game => game.propId === decoration.id && game.players.length === positions.length
      && !!game.basketball && matches(game.basketball)))));
}

for (const line of ["colyseus", "office-v1"] as const) {
  test(`${line}: all six players see a steal cancel the shot and a block reverse the ball`, { timeout: 40_000 }, async t => {
    const office = fixture.office(t, line);
    const players: Connection[] = [];
    for (const [x, z] of positions) {
      players.push(await office.join("hoops" + players.length, { x: COURT_X_M + x, z }));
    }
    const original = { ...decoration };
    t.after(() => { Object.assign(decoration, original); });
    Object.assign(decoration, {
      asset: "activity-basketball", x: COURT_X_M, z: 0,
      width: BASKETBALL_COURT_WIDTH_M, depth: BASKETBALL_COURT_DEPTH_M,
    });
    await office.moveDecoration();
    for (const [index, player] of players.entries()) {
      send(player, "join");
      await player.message<ActivityState>("activity-state", state =>
        state.activities.some(game => game.players.length === index + 1));
    }
    const [blue, orange] = players;
    await wait(COMMAND_GAP_MS);
    send(blue, "charge");
    await allSee(players, game => game.chargingSessionId === blue.id);
    send(orange, "steal");
    await allSee(players, game => game.ball.ownerSessionId === orange.id && !game.chargingSessionId);
    await wait(COMMAND_GAP_MS);
    send(orange, "charge");
    await allSee(players, game => game.chargingSessionId === orange.id);
    await wait(COMMAND_GAP_MS);
    send(blue, "block");
    await allSee(players, game => game.actions?.[blue.id]?.kind === "block");
    send(orange, "release");
    await allSee(players, game => game.ball.mode === "shot" && game.ball.velocity.z > 0);
    const results = await allSee(players, game => game.ball.mode === "loose" && game.ball.velocity.z < 0);
    for (const snapshot of results) {
      const court = snapshot.activities.find(game => game.propId === decoration.id)!;
      assert.deepEqual(court.players.map(player => player.team), ["blue", "orange", "blue", "orange", "blue", "orange"]);
      assert.deepEqual(court.basketball?.scores, { blue: 0, orange: 0 });
      assert.equal(court.basketball?.ball.ownerSessionId, undefined);
    }
  });
}
