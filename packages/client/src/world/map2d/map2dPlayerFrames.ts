import type { GroundHeight } from "@gammyverse/shared";
import { GroundFollower } from "../groundFollower";
import { smoothAvatarPose, isPoseSettled } from "./avatarPoseSmoother";
import { advanceMap2dAvatarVisual, createMap2dAvatarVisual, type Map2dPlayer, type Map2dRenderedPlayer } from "./map2dAvatarVisual";

/** The same gesture begun again starts over: then less of it has passed than before. */
const sameGesture = (current: Map2dPlayer["gesture"], target: Map2dPlayer["gesture"]) => current?.id === target?.id && (target?.elapsedS ?? 0) >= (current?.elapsedS ?? 0);
function sameMetadata(current: Map2dPlayer, target: Map2dPlayer): boolean {
  return current.displayName === target.displayName && current.username === target.username && current.isMaintainer === target.isMaintainer &&
    current.status === target.status && current.handRaised === target.handRaised && current.talking === target.talking && current.thing === target.thing &&
    current.gestureStill === target.gestureStill && sameGesture(current.gesture, target.gesture) && current.characterId === target.characterId && current.petId === target.petId && current.sittingPropId === target.sittingPropId &&
    current.rollingChair === target.rollingChair && current.vehicleId === target.vehicleId && current.vehiclePropId === target.vehiclePropId && current.vehiclePropX === target.vehiclePropX &&
    current.vehiclePropZ === target.vehiclePropZ && current.vehiclePropRotation === target.vehiclePropRotation;
}
function writeMetadata(current: Map2dPlayer, target: Map2dPlayer): void {
  current.displayName = target.displayName;
  current.isMaintainer = target.isMaintainer;
  current.username = target.username;
  current.status = target.status;
  current.handRaised = target.handRaised;
  current.talking = target.talking;
  current.thing = target.thing;
  current.gesture = target.gesture;
  current.gestureStill = target.gestureStill;
  current.characterId = target.characterId;
  current.petId = target.petId;
  current.sittingPropId = target.sittingPropId;
  current.rollingChair = target.rollingChair;
  current.vehicleId = target.vehicleId;
  current.vehiclePropId = target.vehiclePropId;
  current.vehiclePropX = target.vehiclePropX;
  current.vehiclePropZ = target.vehiclePropZ;
  current.vehiclePropRotation = target.vehiclePropRotation;
}
function updatePlayer(current: Map2dRenderedPlayer, target: Map2dPlayer, deltaS: number, local: boolean, animateDance: boolean): boolean {
  const previousX = current.x;
  const previousZ = current.z;
  const previousRotation = current.rotation;
  const metadataChanged = !sameMetadata(current, target);
  smoothAvatarPose(current, target, deltaS, local, current);
  if (isPoseSettled(current, target)) {
    current.x = target.x;
    current.z = target.z;
    current.rotation = target.rotation;
  }
  const visualChanged = advanceMap2dAvatarVisual(current.visual, {
    previousX, previousZ, x: current.x, z: current.z, deltaS, sittingPropId: target.sittingPropId, rollingChair: target.rollingChair, manualMoving: target.manualMoving, dancing: animateDance && target.dancing && !target.vehicleId,
  });
  writeMetadata(current, target);
  return visualChanged || metadataChanged || previousX !== current.x || previousZ !== current.z || previousRotation !== current.rotation;
}
/** Persistent render poses: allocation occurs on join, never for a steady player frame. */
export class Map2dPlayerFrames {
  readonly players = new Map<string, Map2dRenderedPlayer>();
  private readonly climbing = new GroundFollower();
  update(targets: ReadonlyMap<string, Map2dPlayer>, localId: string | null, deltaS: number, animateDance = true, heightAt?: GroundHeight): boolean {
    let changed = false;
    for (const [id, target] of targets) {
      const current = this.players.get(id);
      if (current) {
        changed = updatePlayer(current, target, deltaS, id === localId, animateDance) || changed;
        if (heightAt) changed = this.climb(id, current, heightAt(current.x, current.z), deltaS) || changed;
      } else {
        this.players.set(id, { ...target, visual: createMap2dAvatarVisual(target.sittingPropId, target.rollingChair) });
        if (heightAt) this.climbing.follow(id, heightAt(target.x, target.z), 0);
        changed = true;
      }
    }
    for (const id of this.players.keys()) {
      if (!targets.has(id)) { this.players.delete(id); this.climbing.forget(id); changed = true; }
    }
    return changed;
  }
  private climb(id: string, player: Map2dRenderedPlayer, groundM: number, deltaS: number): boolean {
    const before = player.renderElevationM, missingM = this.climbing.follow(id, groundM, deltaS) - groundM;
    // The map adds the height of the ground itself; this is what the person still lacks.
    player.renderElevationM = missingM === 0 ? undefined : missingM;
    return player.renderElevationM !== before;
  }
  clear(): void { this.players.clear(); this.climbing.clear(); }
}
