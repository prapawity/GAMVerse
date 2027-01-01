import { type RoomLayoutProp } from "@gammyverse/shared";
import { isAnimatedTransporter, vehicleIdleMotion } from "../vehicles/creatureRider";
import { flightBlend } from "../vehicles/poweredMotion";
import { creaturePhase, idleCreaturePhase } from "../vehicles/creatureMotion";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const RUN_FRAMES_PER_CYCLE = 12, IDLE_FRAMES_PER_CYCLE = 8, MS_PER_S = 1000;
const MOVING_MIN_M_PER_S = 0.03;
const VISIBLE_MARGIN_M = 3;
export type CreatureFrame = { phase: number; moving: boolean; frame: number; flight?: number };
type CreatureProp = RoomLayoutProp & { creatureFrame?: CreatureFrame };
type Traveled = { x: number; z: number; phase: number; asset: string; flight: number };

/** Raster pictures and rider height sample the same finite set of poses. */
export function sampleCreatureFrame(phase: number, moving: boolean): CreatureFrame {
  const count = moving ? RUN_FRAMES_PER_CYCLE : IDLE_FRAMES_PER_CYCLE;
  const frame = Math.floor((((phase % 1) + 1) % 1) * count) % count;
  return { phase: frame / count, moving, frame };
}
export const creatureFrameOf = (prop: RoomLayoutProp): CreatureFrame | undefined => (prop as CreatureProp).creatureFrame;

/** Display state follows interpolated movement. It never changes authoritative positions. */
export class Map2dCreatureFrames {
  private readonly traveled = new Map<string, Traveled>();
  private readonly ridden = new Map<string, CreatureFrame>();
  private readonly dropped = new Map<string, { x: number; z: number }>();
  private readonly parkedFrames = new Map<string, number>();
  private readonly savedMounts = new WeakMap<readonly RoomLayoutProp[], readonly RoomLayoutProp[]>();
  private parkedSource: readonly RoomLayoutProp[] | undefined;
  update(players: ReadonlyMap<string, Map2dPlayer>, deltaS: number, nowMs: number, idle: boolean, reduced: boolean, visible: (player: Map2dPlayer) => boolean = () => true): boolean {
    let changed = false;
    this.ridden.clear();
    this.dropped.clear();
    for (const [id, player] of players) {
      const asset = player.vehicleId;
      if (!asset && player.vehiclePropId && player.vehiclePropX !== undefined && player.vehiclePropZ !== undefined) {
        this.dropped.set(player.vehiclePropId, { x: player.vehiclePropX, z: player.vehiclePropZ });
      }
      if (!asset || !isAnimatedTransporter(asset)) { delete player.creatureFrame; this.traveled.delete(id); continue; }
      const before = this.traveled.get(id);
      const distanceM = before?.asset === asset ? Math.hypot(player.x - before.x, player.z - before.z) : 0;
      const moving = !reduced && deltaS > 0 && distanceM / deltaS > MOVING_MIN_M_PER_S;
      const phase = moving ? creaturePhase(asset, before?.phase ?? 0, distanceM, deltaS, true)
        : idle && !reduced && vehicleIdleMotion(asset) ? idleCreaturePhase(id, nowMs / MS_PER_S) : 0;
      const flight = reduced ? 0 : Math.round(flightBlend(asset,before?.flight ?? 0,deltaS,moving)*12)/12;
      const sampled = { ...sampleCreatureFrame(phase, moving), ...(flight ? { flight } : {}) }, previous = player.creatureFrame;
      changed ||= visible(player) && (sampled.frame !== previous?.frame || sampled.moving !== previous?.moving || sampled.flight !== previous?.flight);
      player.creatureFrame = sampled;
      this.traveled.set(id, { x: player.x, z: player.z, phase, asset, flight: reduced ? 0 : flightBlend(asset,before?.flight ?? 0,deltaS,moving) });
      this.ridden.set(player.vehiclePropId || `auto-vehicle:${id}`, sampled);
    }
    for (const id of this.traveled.keys()) if (!players.has(id)) this.traveled.delete(id);
    return changed;
  }
  private mounts(saved: readonly RoomLayoutProp[]): readonly RoomLayoutProp[] {
    let mounts = this.savedMounts.get(saved);
    if (!mounts) this.savedMounts.set(saved, mounts = saved.filter(prop => isAnimatedTransporter(prop.asset)));
    return mounts;
  }
  idleChanged(saved: readonly RoomLayoutProp[], p: Map2dProjection, nowMs: number, enabled: boolean): boolean {
    if (saved !== this.parkedSource) { this.parkedSource = saved; this.parkedFrames.clear(); }
    let changed = false;
    for (const prop of this.mounts(saved)) {
      if (this.ridden.has(prop.id)) continue;
      const point = worldToScreen(p, this.dropped.get(prop.id) ?? prop), marginPx = VISIBLE_MARGIN_M * p.pxPerM;
      if (point.x < -marginPx || point.x > p.widthPx + marginPx || point.y < -marginPx || point.y > p.heightPx + marginPx) continue;
      const frame = sampleCreatureFrame(enabled && vehicleIdleMotion(prop.asset) ? idleCreaturePhase(prop.id, nowMs / MS_PER_S) : 0, false).frame;
      changed ||= this.parkedFrames.get(prop.id) !== frame;
      this.parkedFrames.set(prop.id, frame);
    }
    return changed;
  }
  /** All mounts live outside the static scenery cache, including ones nobody has ridden. */
  props(saved: readonly RoomLayoutProp[], moved: readonly RoomLayoutProp[], nowMs: number, idle: boolean, reduced: boolean): RoomLayoutProp[] {
    const movingIds = new Set(moved.map(prop => prop.id));
    const all = [...moved, ...this.mounts(saved).filter(prop => !movingIds.has(prop.id))];
    return all.map(prop => !isAnimatedTransporter(prop.asset) ? prop : ({
      ...prop, creatureFrame: this.ridden.get(prop.id) ?? sampleCreatureFrame(idle && !reduced && vehicleIdleMotion(prop.asset) ? idleCreaturePhase(prop.id, nowMs / MS_PER_S) : 0, false),
    } satisfies CreatureProp));
  }
  clear(): void { this.traveled.clear(); this.ridden.clear(); this.dropped.clear(); this.parkedFrames.clear(); this.parkedSource = undefined; }
}
