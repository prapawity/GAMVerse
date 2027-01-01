import * as THREE from "three";
import { ART_VOXELS_PER_M, PALM, PERSON_SKELETON, BASKETBALL_ACTION_DURATION_MS, type ActivitySnapshot } from "@gammyverse/shared";
import { createProceduralHumanoidRig, type ProceduralHumanoidRig, poseProceduralHumanoidBasketball } from "../proceduralHumanoidMotion";
import { basketballPose, type BasketballPose, type BasketballPoseAction } from "./basketballPose";
import { BasketballPossessions, CATCH_DURATION_MS } from "./basketballPossession";

const PERSON_BONES = ["body", "armL", "armR", "foreL", "foreR", "legL", "legR", "shinL", "shinR"] as const;
type SavedBone = { bone: THREE.Object3D; base: THREE.Quaternion };
type Rig = { bones: SavedBone[]; person: boolean; generic: ProceduralHumanoidRig | null; applied: boolean };
const turn = new THREE.Quaternion(), angles = new THREE.Euler();
const AXIS_X = new THREE.Vector3(1, 0, 0);

export function basketballActionFor(states: readonly ActivitySnapshot[], sessionId: string, nowMs: number, caught?: BasketballPoseAction): BasketballPoseAction | undefined {
  for (const state of states) {
    if (state.phase !== "playing" || !state.basketball || !state.players.some(player => player.sessionId === sessionId)) continue;
    const game = state.basketball;
    if (game.chargingSessionId === sessionId) return { kind: "charge", startedAtMs: game.chargeStartedAtMs ?? 0 };
    const action = game.actions?.[sessionId];
    if (action && nowMs - action.startedAtMs < BASKETBALL_ACTION_DURATION_MS[action.kind] && !(action.kind === "steal" && game.ball.ownerSessionId === sessionId)) return action;
    if (caught && game.ball.ownerSessionId === sessionId) return caught;
    if (game.ball.ownerSessionId === sessionId) return game.chargingSessionId === sessionId
      ? { kind: "charge", startedAtMs: game.chargeStartedAtMs ?? 0 }
      : { kind: "dribble", startedAtMs: 0 };
  }
  return undefined;
}

/** Private bone overrides restored before the normal locomotion animation on every frame. */
export class BasketballAvatars {
  private rigs = new WeakMap<THREE.Object3D, Rig>();
  private palm = new THREE.Vector3();
  private possessions = new BasketballPossessions();
  private snapshots: readonly ActivitySnapshot[] | undefined;
  private catches = new Map<string, BasketballPoseAction>();
  handPosition(model: THREE.Object3D | undefined): THREE.Vector3 | undefined {
    if (!model) return undefined;
    const fore = model.getObjectByName("foreR");
    if (fore) {
      this.palm.set((PALM[0] - PERSON_SKELETON.foreR.at[0]) / ART_VOXELS_PER_M,
        (PALM[1] - PERSON_SKELETON.foreR.at[1]) / ART_VOXELS_PER_M,
        (PALM[2] - PERSON_SKELETON.foreR.at[2]) / ART_VOXELS_PER_M);
      fore.updateWorldMatrix(true, false);
      return fore.localToWorld(this.palm);
    }
    const arm = this.rigs.get(model)?.generic?.rightForearm?.bone;
    if (!arm) return undefined;
    const hand = arm.children.find(child => child instanceof THREE.Bone);
    return (hand ?? arm).getWorldPosition(this.palm);
  }
  begin(model: THREE.Object3D | undefined): void {
    if (!model) return;
    const rig = this.rigs.get(model);
    if (rig?.applied) {
      for (const joint of rig.bones) joint.bone.quaternion.copy(joint.base);
      rig.applied = false;
    }
  }
  apply(model: THREE.Object3D | undefined, states: readonly ActivitySnapshot[], sessionId: string, nowMs: number, motion = true): number {
    if (!model) return 0;
    if (this.snapshots !== states) {
      this.snapshots = states;
      this.possessions.retain(states);
      this.catches.clear();
      for (const state of states) {
        const catchAction = this.possessions.observe(state, nowMs), owner = state.basketball?.ball.ownerSessionId;
        if (owner && catchAction) this.catches.set(owner, catchAction);
      }
    }
    const received = this.catches.get(sessionId);
    const caught = received && nowMs - received.startedAtMs < CATCH_DURATION_MS ? received : undefined;
    const action = basketballActionFor(states, sessionId, nowMs, caught);
    if (!action) return 0;
    const pose = basketballPose(action, nowMs);
    if (pose.weight === 0) return 0;
    let rig = this.rigs.get(model);
    if (!rig) {
      const person = !!model.getObjectByName("armR") && !!model.getObjectByName("shinL");
      const generic = person ? null : createProceduralHumanoidRig(model, true);
      const bones = person ? PERSON_BONES.flatMap(name => { const bone = model.getObjectByName(name); return bone ? [{ bone, base: bone.quaternion.clone() }] : []; })
        : Object.values(generic ?? {}).map(joint => ({ bone: joint.bone, base: joint.bone.quaternion.clone() }));
      rig = { person, generic, bones, applied: false };
      this.rigs.set(model, rig);
    }
    for (const joint of rig.bones) joint.base.copy(joint.bone.quaternion);
    rig.applied = true;
    if (rig.person) this.person(rig, pose);
    else if (rig.generic) {
      poseProceduralHumanoidBasketball(rig.generic, pose);
      for (const joint of rig.bones) joint.bone.quaternion.slerpQuaternions(joint.base, joint.bone.quaternion, pose.weight);
    }
    return motion ? pose.jumpM - pose.crouchRad * 0.12 : 0;
  }
  private person(rig: Rig, pose: BasketballPose): void {
    const targets: Partial<Record<typeof PERSON_BONES[number], number>> = {
      body: pose.leanRad, armL: pose.armLeftRad, armR: pose.armRightRad,
      foreL: pose.foreLeftRad, foreR: pose.foreRightRad,
    };
    for (const joint of rig.bones) {
      const target = targets[joint.bone.name as keyof typeof targets];
      if (target !== undefined) {
        const spreadRad = pose.armRightRad < -2 ? 0.5 : 0.12;
        turn.setFromEuler(angles.set(target, 0, joint.bone.name === "armL" ? -spreadRad : joint.bone.name === "armR" ? spreadRad : 0));
        joint.bone.quaternion.slerpQuaternions(joint.base, turn, pose.weight);
      } else if (pose.crouchRad > 0) {
        turn.setFromAxisAngle(AXIS_X, joint.bone.name.startsWith("shin") ? pose.crouchRad * 1.6 : -pose.crouchRad);
        joint.bone.quaternion.copy(joint.base).multiply(turn);
      }
    }
  }
}
