import type { ActivitySnapshot } from "@gammyverse/shared";
import type { BasketballPoseAction } from "./basketballPose";
export const CATCH_DURATION_MS = 320;
type Possession = { owner?: string; mode: string; caughtAtMs?: number };
/** Detects possession changes in snapshots without delaying any gameplay command. */
export class BasketballPossessions {
  private games = new Map<string, Possession>();
  observe(state: ActivitySnapshot, nowMs: number): BasketballPoseAction | undefined {
    const game = state.basketball;
    if (!game || state.phase !== "playing") { this.games.delete(state.propId); return undefined; }
    const owner = game.ball.ownerSessionId, previous = this.games.get(state.propId);
    let caughtAtMs = previous?.caughtAtMs;
    if (owner !== previous?.owner) {
      const stolen = owner && previous?.owner && game.actions?.[owner]?.kind === "steal";
      caughtAtMs = owner && previous && (previous.mode === "pass" || stolen) ? nowMs : undefined;
    }
    if (!owner || caughtAtMs !== undefined && nowMs - caughtAtMs >= CATCH_DURATION_MS) caughtAtMs = undefined;
    this.games.set(state.propId, { owner, mode: game.ball.mode, caughtAtMs });
    return caughtAtMs === undefined ? undefined : { kind: "catch", startedAtMs: caughtAtMs };
  }
  retain(states: readonly ActivitySnapshot[]): void {
    const live = new Set(states.map(state => state.propId));
    for (const id of this.games.keys()) if (!live.has(id)) this.games.delete(id);
  }
}
