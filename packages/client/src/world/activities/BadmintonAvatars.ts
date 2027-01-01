import * as THREE from "three";
import { TENNIS_ACTION_DURATION_MS, BADMINTON_ACTION_DURATION_MS, PINGPONG_ACTION_DURATION_MS, ART_VOXELS_PER_M, PALM, PERSON_SKELETON, type ActivitySnapshot } from "@gammyverse/shared";
import { createGolfPutter } from "./golfPutter";
import { GOLF_SWING_DURATION_MS } from "./golfVisual";
import { createTablePaddle } from "./tablePaddle";
const SWING_DURATION_MS = BADMINTON_ACTION_DURATION_MS;
type Rig = { sessionId: string; kind: ActivitySnapshot["kind"]; model: THREE.Object3D; racket: THREE.Group; arm?: THREE.Object3D; fore?: THREE.Object3D; armBase: THREE.Quaternion; foreBase: THREE.Quaternion; applied: boolean };
/** A lightweight racket and upper-body swing layered over normal movement. */
export class BadmintonAvatars {
  private paddle?: THREE.Group;
  private paddleResources: Array<THREE.Material | THREE.BufferGeometry> = [];
  private rigs = new Map<THREE.Object3D, Rig>();
  private snapshots?: readonly ActivitySnapshot[];
  private frame = new THREE.TorusGeometry(0.14, 0.018, 4, 16);
  private handle = new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6);
  private strings = new THREE.CircleGeometry(0.13, 12);
  private green = new THREE.MeshLambertMaterial({ color: "#c8ef64" });
  private white = new THREE.MeshBasicMaterial({ color: "#fffce7", transparent: true, opacity: 0.4, wireframe: true, side: THREE.DoubleSide });
  begin(model: THREE.Object3D | undefined) {
    const rig = model && this.rigs.get(model);
    if (rig?.applied) { rig.arm?.quaternion.copy(rig.armBase); rig.fore?.quaternion.copy(rig.foreBase); rig.applied = false; }
  }
  apply(model: THREE.Object3D | undefined, states: readonly ActivitySnapshot[], sessionId: string, nowMs: number) {
    if (!model) return;
    if (states !== this.snapshots) {
      this.snapshots = states;
      const players = new Set(states.filter(state => (state.kind === "tennis" || state.kind === "badminton" || state.kind === "pingpong" || state.kind === "golf")).flatMap(state => state.players.map(player => player.sessionId)));
      for (const [key, rig] of this.rigs) if (!players.has(rig.sessionId)) { this.begin(key); rig.racket.removeFromParent(); this.rigs.delete(key); }
    }
    const state = states.find(state => (state.kind === "tennis" || state.kind === "badminton" || state.kind === "pingpong" || state.kind === "golf") && state.players.some(player => player.sessionId === sessionId));
    let rig = this.rigs.get(model);
    if (!state) { if (rig) rig.racket.visible = false; return; }
    if (rig && rig.kind !== state.kind) { this.begin(model); rig.racket.removeFromParent(); this.rigs.delete(model); rig = undefined; }
    if (!rig) {
      let racket = new THREE.Group(); const hoop = new THREE.Mesh(this.frame, this.green), handle = new THREE.Mesh(this.handle, this.green), strings = new THREE.Mesh(this.strings, this.white);
      hoop.position.y = 0.32; strings.position.y = 0.32; handle.position.y = 0.12; racket.add(hoop, handle, strings);
      if (state.kind === "pingpong") {
        this.paddle ??= createTablePaddle(color => { const m = new THREE.MeshLambertMaterial({color}); this.paddleResources.push(m); return m; }, g => { this.paddleResources.push(g); return g; });
        racket = this.paddle.clone();
      }
      if (state.kind === "golf") racket = createGolfPutter(color => { const m = new THREE.MeshLambertMaterial({ color }); this.paddleResources.push(m); return m; }, g => { this.paddleResources.push(g); return g; });
      racket.name = state.kind === "tennis" ? "activity-tennis-racket" : state.kind === "golf" ? "activity-golf-putter" : state.kind === "pingpong" ? "activity-pingpong-paddle" : "activity-badminton-racket";
      const arm = model.getObjectByName("armR"), fore = model.getObjectByName("foreR");
      if (fore) { racket.position.set((PALM[0] - PERSON_SKELETON.foreR.at[0]) / ART_VOXELS_PER_M, (PALM[1] - PERSON_SKELETON.foreR.at[1]) / ART_VOXELS_PER_M, (PALM[2] - PERSON_SKELETON.foreR.at[2]) / ART_VOXELS_PER_M); fore.add(racket); }
      else { racket.position.set(0.4, 0.75, 0.25); model.add(racket); }
      racket.position.x += 0.07;
      racket.rotation.x = -0.9;
      rig = { sessionId, kind: state.kind, model, racket, arm, fore, armBase: new THREE.Quaternion(), foreBase: new THREE.Quaternion(), applied: false }; this.rigs.set(model, rig);
    }
    rig.racket.visible = true;
    const action = (state.tennis ?? state.pingpong ?? state.badminton)?.actions[sessionId], elapsedMs = action ? nowMs - action.startedAtMs : Infinity;
    const durationMs = state.kind === "tennis" ? TENNIS_ACTION_DURATION_MS : state.kind === "pingpong" ? PINGPONG_ACTION_DURATION_MS : SWING_DURATION_MS;
    const puttAt = state.golf?.balls[sessionId]?.lastPuttAtMs;
    const puttElapsedMs = puttAt === undefined ? Infinity : nowMs - puttAt;
    const golfSwing = puttElapsedMs >= 0 && puttElapsedMs < GOLF_SWING_DURATION_MS ? Math.sin(puttElapsedMs / GOLF_SWING_DURATION_MS * Math.PI) : 0;
    const swing = state.kind === "golf" ? golfSwing : action && elapsedMs >= 0 && elapsedMs <= durationMs ? Math.sin(elapsedMs / durationMs * Math.PI) : 0;
    if (rig.arm && rig.fore) {
      rig.armBase.copy(rig.arm.quaternion); rig.foreBase.copy(rig.fore.quaternion); rig.applied = true;
      rig.arm.rotation.set(-0.5 - swing * (action?.kind === "serve" ? 2.8 : action?.kind === "smash" ? 2.4 : 1.6), swing * 0.45, 0.8);
      rig.fore.rotation.x = -0.6 - swing * 0.8;
    } else rig.racket.rotation.x = -0.9 - swing * 1.8;
  }
  dispose() { for (const rig of this.rigs.values()) { this.begin(rig.model); rig.racket.removeFromParent(); } this.rigs.clear(); for (const resource of [...this.paddleResources, this.frame, this.handle, this.strings, this.green, this.white]) resource.dispose(); }
}
