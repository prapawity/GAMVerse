import test, { after } from "node:test";
import assert from "node:assert/strict";
import { decoration, startOfficeServer } from "./officeServer.js";
import {
  golfSuggestedPower,
  GOLF_TEE_Z_M,
  GOLF_CUP,
  type ActivityState,
} from "@gammyverse/shared";
const fixture = await startOfficeServer();
after(() => fixture.stop());
for (const line of ["colyseus", "office-v1"] as const) {
  test(
    `${line}: golf scores the authenticated ball and broadcasts both independent players`,
    { timeout: 30000 },
    async (t) => {
      const original = { ...decoration };
      t.after(() => Object.assign(decoration, original));
      Object.assign(decoration, {
        asset: "activity-golf",
        x: -10,
        z: 0,
        rotation: 0,
        width: 6,
        depth: 16,
        collision: false,
      });
      const office = fixture.office(t, line);
      await office.moveDecoration();
      const a = await office.join("golferA", { x: -10, z: 6.9 }),
        b = await office.join("golferB", { x: -8.6, z: 6.8 });
      a.send("activity-command", { propId: decoration.id, action: "join" });
      await Promise.race([
        a.message<ActivityState>("activity-state", (s) =>
          s.activities.some((g) => g.kind === "golf" && g.players.length === 1),
        ),
        a.message<any>("activity-error").then((e) => {
          throw Error(e.message + JSON.stringify(a.person()));
        }),
      ]);
      b.send("activity-command", { propId: decoration.id, action: "join" });
      await a.message<ActivityState>("activity-state", (s) =>
        s.activities.some((g) => g.kind === "golf" && g.players.length === 2),
      );
      await new Promise((resolve) => setTimeout(resolve, 150));
      a.send("activity-command", {
        propId: decoration.id,
        action: "putt",
        yawRad: 0,
        power: golfSuggestedPower(GOLF_TEE_Z_M - GOLF_CUP.z),
      });
      const snapshots = await Promise.all(
        [a, b].map((p) =>
          p.message<ActivityState>("activity-state", (s) =>
            s.activities.some((g) =>
              Object.values(g.golf?.balls ?? {}).some((ball) => ball.holed),
            ),
          ),
        ),
      );
      for (const s of snapshots) {
        const balls = Object.values(
          s.activities.find((g) => g.kind === "golf")!.golf!.balls,
        );
        assert.equal(balls.filter((v) => v.holed && v.strokes === 1).length, 1);
        assert.equal(
          balls.filter((v) => !v.holed && v.strokes === 0).length,
          1,
        );
      }
    },
  );
}
