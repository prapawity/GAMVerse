import * as THREE from "three";
import { ChessPieces } from "./ChessPieces";
import {
  BASKETBALL_GRAVITY_MPS2,
  BASKETBALL_HOOP_DISTANCE_M,
  activityLocalPosition,
  type ActivitySnapshot,
  type RoomLayoutProp,
} from "@gammyverse/shared";
import { fenSquares, INITIAL_CHESS_FEN } from "./activityBoard";

import { CHESS_CELL_M, CHESS_BOARD_Y_M, chessSquareAt, chessSquarePosition } from "./activityPicking";
import type { ActivityInteraction } from "./activityInteraction";
import type { CameraFrame } from "../camera/cameraFrame";
import { basketballPose } from "./basketballPose";
import { BasketballPossessions } from "./basketballPossession";
import { basketballGuidePoints } from "./basketballGuide";

const BALL_RADIUS_M = 0.12,
  BALL_EXTRAPOLATION_MAX_S = 0.15;
const RELEASE_HAND_BLEND_MS = 140;
const CHESS_CAMERA_HEIGHT_M = 2.6,
  CHESS_CAMERA_BACK_M = 1.25,
  CHESS_CAMERA_FOV_DEG = 42,
  CHESS_CAMERA_NEAR_M = 0.05;
const DRIBBLE_SIDE_M = 0.35,
  CHARGE_RING_Y_M = 2.1;
type Person = { x: number; z: number; rotation: number };
type FrameContext = {
  players?: ReadonlyMap<string, Person>;
  localSessionId?: string | null;
  /** The camera-attached sports hands render the local held ball in first person. */
  firstPerson?: boolean;
  interaction?: ActivityInteraction;
  aim?: { propId: string; yawRad: number; elevationRad: number; assisted: boolean } | null;
  avatarHeightM?: (sessionId: string) => number;
  ballHand?: (sessionId: string) => THREE.Vector3 | undefined;
};
type Entry = {
  root: THREE.Group;
  fen: string;
  balls: Map<string, THREE.Mesh>;
  highlights: THREE.Group;
  highlightKey: string;
  teams: THREE.Group;
  teamById: Map<string, THREE.Mesh>;
  halo: THREE.Mesh;
  aim: THREE.Mesh;
  shotGuide?: THREE.Group;
  lastHeld?: THREE.Vector3;
  heldBy?: string;
  releaseBlendAtMs?: number;
  caughtAtMs?: number;
  caughtFrom?: THREE.Vector3;
};
/** Transient board pieces and shots share the placed activity's coordinate system. */
export class ActivityWorld {
  private readonly possessions = new BasketballPossessions();
  chessCursor: string | null = null;
  private entries = new Map<string, Entry>();
  private knownProps: readonly RoomLayoutProp[] | null = null;
  private activityProps: readonly RoomLayoutProp[] = [];
  private knownStates: readonly ActivitySnapshot[] | null = null;
  private stateById = new Map<string, ActivitySnapshot>();
  private readonly root = new THREE.Group();
  private readonly chessPieces = new ChessPieces();
  private readonly blue = new THREE.MeshBasicMaterial({
    color: "#3689ff",
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  private readonly teamOrange = new THREE.MeshBasicMaterial({
    color: "#ff853c",
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  private readonly selected = new THREE.MeshBasicMaterial({
    color: "#ffda63",
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  private readonly legal = new THREE.MeshBasicMaterial({
    color: "#30e9a8",
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  private readonly ring = new THREE.RingGeometry(0.38, 0.48, 32);
  private readonly square = new THREE.PlaneGeometry(CHESS_CELL_M * 0.9, CHESS_CELL_M * 0.9);
  private readonly aimGeometry = new THREE.CylinderGeometry(0.025, 0.025, 1, 6);
  private readonly guideDotGeometry = new THREE.SphereGeometry(0.055, 6, 4);
  private readonly guideMaterial = new THREE.MeshBasicMaterial({ color: "#ffe27a" });
  private readonly orange = new THREE.MeshLambertMaterial({ color: "#ef793b" });
  private readonly ballGeometry = new THREE.SphereGeometry(BALL_RADIUS_M, 16, 12);
  constructor(scene: THREE.Scene) {
    scene.add(this.root);
  }
  frame(
    props: readonly RoomLayoutProp[],
    states: readonly ActivitySnapshot[],
    nowMs: number,
    offsetX: number,
    offsetZ: number,
    heightAt: (x: number, z: number) => number,
    context: FrameContext = {},
  ) {
    if (this.knownProps !== props) {
      this.knownProps = props;
      this.activityProps = props.filter(
        (prop) => prop.asset === "activity-chess" || prop.asset === "activity-basketball",
      );
    }
    if (this.knownStates !== states) {
      this.possessions.retain(states);
      this.knownStates = states;
      this.stateById = new Map(states.map((state) => [state.propId, state]));
    }
    const live = new Set<string>();
    for (const prop of this.activityProps) {
      live.add(prop.id);
      let entry = this.entries.get(prop.id);
      if (!entry) {
        entry = {
          root: new THREE.Group(),
          fen: "",
          balls: new Map(),
          highlights: new THREE.Group(),
          highlightKey: "",
          teams: new THREE.Group(),
          teamById: new Map(),
          halo: new THREE.Mesh(this.ring, this.selected),
          aim: new THREE.Mesh(this.aimGeometry, this.selected),
        };
        this.entries.set(prop.id, entry);
        this.root.add(entry.root);
        entry.root.add(entry.highlights, entry.teams);
        entry.teams.add(entry.halo, entry.aim);
      }
      entry.root.position.set(
        prop.x + offsetX,
        heightAt(prop.x + offsetX, prop.z + offsetZ) + (prop.elevation ?? 0),
        prop.z + offsetZ,
      );
      entry.root.rotation.y = prop.rotation;
      const state = this.stateById.get(prop.id);
      if (prop.asset === "activity-chess") {
        const fen = state?.fen ?? INITIAL_CHESS_FEN;
        if (entry.fen !== fen) {
          entry.fen = fen;
          for (const child of [...entry.root.children])
            if (child !== entry.highlights && child !== entry.teams) child.removeFromParent();
          fenSquares(fen).forEach((piece, index) => {
            if (!piece) return;
            const point = chessSquarePosition(`${"abcdefgh"[index % 8]}${8 - Math.floor(index / 8)}`);
            const pieceRoot = this.chessPieces.make(piece, `${"abcdefgh"[index % 8]}${8 - Math.floor(index / 8)}`);
            pieceRoot.position.set(point.x, CHESS_BOARD_Y_M, point.z);
            entry!.root.add(pieceRoot);
          });
        }
        this.highlights(entry, state, context.interaction);
      } else if (state?.basketball) this.basketball(entry, prop, state, nowMs, context);
      else {
        for (const ball of entry.balls.values()) ball.visible = false;
        for (const marker of entry.teams.children) marker.visible = false;
        if (entry.shotGuide) entry.shotGuide.visible = false;
      }
    }
    for (const [id, entry] of this.entries)
      if (!live.has(id)) {
        entry.root.removeFromParent();
        this.entries.delete(id);
      }
  }
  private highlights(entry: Entry, state: ActivitySnapshot | undefined, input: ActivityInteraction | undefined) {
    const key = `${state?.fen}/${input?.propId}/${input?.square}/${this.chessCursor}`;
    if (entry.highlightKey === key) return;
    entry.highlightKey = key;
    entry.highlights.clear();
    if (input?.propId !== state?.propId) return;
    const squares = new Map<string, THREE.Material>();
    if (this.chessCursor) squares.set(this.chessCursor, this.blue);
    if (input?.square) {
      squares.set(input.square, this.selected);
      for (const move of state?.legalMoves ?? []) if (move.from === input.square) squares.set(move.to, this.legal);
    }
    for (const [square, material] of squares) {
      const mesh = new THREE.Mesh(this.square, material),
        point = chessSquarePosition(square);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(point.x, CHESS_BOARD_Y_M + 0.006, point.z);
      entry.highlights.add(mesh);
    }
  }
  private basketball(
    entry: Entry,
    prop: RoomLayoutProp,
    state: ActivitySnapshot,
    nowMs: number,
    context: FrameContext,
  ) {
    const game = state.basketball!,
      ballState = game.ball;
    const caught = this.possessions.observe(state, nowMs);
    let ball = entry.balls.get("court");
    if (!ball) {
      ball = new THREE.Mesh(this.ballGeometry, this.orange);
      ball.name = "activity-basketball-ball";
      entry.balls.set("court", ball);
      entry.root.add(ball);
    }
    for (const old of entry.balls.values()) old.visible = old === ball;
    const owner = ballState.ownerSessionId ? context.players?.get(ballState.ownerSessionId) : undefined;
    if (owner) {
      if (caught && caught.startedAtMs !== entry.caughtAtMs) {
        entry.caughtAtMs = caught.startedAtMs;
        entry.caughtFrom = ball.position.clone();
      }
      const local = activityLocalPosition(owner, prop);
      const gathering = game.chargingSessionId === ballState.ownerSessionId;
      const pose = basketballPose(gathering ? { kind: "charge", startedAtMs: game.chargeStartedAtMs ?? nowMs } : caught ?? { kind: "dribble", startedAtMs: 0 }, nowMs);
      const heightScale = (context.avatarHeightM?.(ballState.ownerSessionId!) ?? 1.8) / 1.8;
      const heading = owner.rotation - prop.rotation;
      const sideM = gathering ? 0.08 : DRIBBLE_SIDE_M, forwardM = gathering ? 0.36 : 0.22;
      ball.position.set(
        local.x + Math.cos(heading) * sideM + Math.sin(heading) * forwardM,
        BALL_RADIUS_M + (pose.ballY_M - BALL_RADIUS_M) * heightScale - pose.crouchRad * 0.12,
        local.z - Math.sin(heading) * sideM + Math.cos(heading) * forwardM,
      );
      const hand = context.ballHand?.(ballState.ownerSessionId!);
      if (hand) {
        entry.root.updateWorldMatrix(true, false);
        ball.position.copy(hand);
        entry.root.worldToLocal(ball.position);
        if (!gathering) {
          ball.position.x += Math.cos(heading) * 0.04;
          ball.position.z -= Math.sin(heading) * 0.04;
          ball.position.y = BALL_RADIUS_M + Math.max(0, ball.position.y - BALL_RADIUS_M * 1.4) * pose.bounce;
        }
      }
      if (caught && entry.caughtFrom) {
        const blend = Math.max(0, Math.min(1, (nowMs - caught.startedAtMs) / RELEASE_HAND_BLEND_MS));
        ball.position.lerpVectors(entry.caughtFrom, ball.position, blend * (2 - blend));
      } else { entry.caughtFrom = undefined; entry.caughtAtMs = undefined; }
      entry.lastHeld ??= new THREE.Vector3();
      entry.lastHeld.copy(ball.position);
      entry.heldBy = ballState.ownerSessionId;
      entry.releaseBlendAtMs = undefined;
    } else {
      const dtS = Math.max(0, Math.min(BALL_EXTRAPOLATION_MAX_S, (nowMs - ballState.atMs) / 1000));
      ball.position.set(
        ballState.position.x + ballState.velocity.x * dtS,
        Math.max(
          BALL_RADIUS_M,
          ballState.position.y + ballState.velocity.y * dtS - (BASKETBALL_GRAVITY_MPS2 * dtS * dtS) / 2,
        ),
        ballState.position.z + ballState.velocity.z * dtS,
      );
      if (entry.heldBy) {
        entry.releaseBlendAtMs = game.releasedAtMs;
        entry.heldBy = undefined;
      }
      if (entry.lastHeld && entry.releaseBlendAtMs !== undefined) {
        const blend = Math.max(0, Math.min(1, (nowMs - entry.releaseBlendAtMs) / RELEASE_HAND_BLEND_MS));
        if (blend < 1) ball.position.lerpVectors(entry.lastHeld, ball.position, blend * (2 - blend));
        else { entry.lastHeld = undefined; entry.releaseBlendAtMs = undefined; }
      }
    }
    ball.rotation.z = nowMs / 160;
    ball.visible = !(context.firstPerson && context.localSessionId && ballState.ownerSessionId === context.localSessionId);
    const playerIds = new Set(state.players.map((player) => player.sessionId));
    for (const [id, mesh] of entry.teamById) {
      if (!playerIds.has(id)) {
        mesh.removeFromParent();
        entry.teamById.delete(id);
      } else mesh.visible = false;
    }
    entry.halo.visible = false;
    entry.aim.visible = false;
    if (entry.shotGuide) entry.shotGuide.visible = false;
    for (const player of state.players) {
      const person = context.players?.get(player.sessionId);
      if (!person) continue;
      const local = activityLocalPosition(person, prop);
      let ring = entry.teamById.get(player.sessionId);
      if (!ring) {
        ring = new THREE.Mesh(this.ring);
        entry.teamById.set(player.sessionId, ring);
        entry.teams.add(ring);
      }
      ring.visible = true;
      ring.material = player.team === "orange" ? this.teamOrange : this.blue;
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(local.x, 0.09, local.z);
      entry.teams.add(ring);
      if (player.sessionId === ballState.ownerSessionId) {
        const halo = entry.halo;
        halo.visible = true;
        halo.scale.setScalar(0.7);
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(local.x, CHARGE_RING_Y_M, local.z);
        entry.teams.add(halo);
        if (player.sessionId === context.localSessionId) {
          const targetZ = player.team === "orange" ? BASKETBALL_HOOP_DISTANCE_M : -BASKETBALL_HOOP_DISTANCE_M;
          const from = new THREE.Vector3(local.x, 0.12, local.z),
            to = new THREE.Vector3(0, 0.12, targetZ);
          if (context.aim?.propId === prop.id) {
            const reach = from.distanceTo(to);
            to.set(from.x + Math.sin(context.aim.yawRad) * reach, 0.12, from.z - Math.cos(context.aim.yawRad) * reach);
          }
          const delta = to.clone().sub(from);
          const points = basketballGuidePoints(local, targetZ, context.aim?.yawRad ?? Math.atan2(-local.x, local.z - targetZ));
          if (!entry.shotGuide && points.length) {
            entry.shotGuide = new THREE.Group();
            entry.shotGuide.name = "activity-basketball-shot-guide";
            for (const _point of points) entry.shotGuide.add(new THREE.Mesh(this.guideDotGeometry, this.guideMaterial));
            entry.root.add(entry.shotGuide);
          }
          if (entry.shotGuide) {
            entry.shotGuide.visible = points.length > 0;
            points.forEach((point, i) => entry.shotGuide!.children[i]?.position.set(point.x, point.y, point.z));
          }
          const aim = entry.aim;
          aim.visible = true;
          aim.position.copy(from.add(to).multiplyScalar(0.5));
          aim.scale.y = delta.length();
          aim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
          entry.teams.add(aim);
        }
      }
    }
  }
  targetPosition(propId: string): THREE.Vector3 | undefined {
    const ball = this.entries.get(propId)?.balls.get("court");
    return ball?.visible ? ball.getWorldPosition(new THREE.Vector3()) : undefined;
  }
  legalDestination(propId: string, from: string, to: string) {
    return Boolean(this.stateById.get(propId)?.legalMoves?.some((move) => move.from === from && move.to === to));
  }
  pickSquare(camera: THREE.Camera, xNdc: number, yNdc: number, propId: string): string | null {
    const entry = this.entries.get(propId);
    if (!entry) return null;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(xNdc, yNdc), camera);
    entry.root.updateWorldMatrix(true, true);
    const hit = ray.intersectObjects(entry.root.children, true).find((hit) => {
      let object: THREE.Object3D | null = hit.object;
      while (object && object !== entry.root) {
        if (typeof object.userData.chessSquare === "string") return true;
        object = object.parent;
      }
      return false;
    });
    if (hit) {
      let object: THREE.Object3D | null = hit.object;
      while (object && object !== entry.root) {
        if (typeof object.userData.chessSquare === "string") return object.userData.chessSquare;
        object = object.parent;
      }
    }
    const origin = entry.root.localToWorld(new THREE.Vector3(0, CHESS_BOARD_Y_M, 0));
    const point = ray.ray.intersectPlane(
      new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), origin),
      new THREE.Vector3(),
    );
    if (!point) return null;
    const local = entry.root.worldToLocal(point);
    return chessSquareAt(local.x, local.z);
  }
  focusCamera(frame: CameraFrame, input: ActivityInteraction | undefined, aspect = 1) {
    const entry = input?.propId ? this.entries.get(input.propId) : undefined;
    if (!entry) return;
    const target = entry.root.position.clone().add(new THREE.Vector3(0, CHESS_BOARD_Y_M, 0));
    frame.focus.copy(target);
    frame.pose.lookAt.copy(target);
    const offset = new THREE.Vector3(0, CHESS_CAMERA_HEIGHT_M, CHESS_CAMERA_BACK_M)
      .multiplyScalar(Math.max(1, 0.95 / aspect))
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), entry.root.rotation.y);
    frame.pose.position.copy(target).add(offset);
    frame.pose.fov = CHESS_CAMERA_FOV_DEG;
    frame.near = CHESS_CAMERA_NEAR_M;
  }
  dispose() {
    this.chessPieces.dispose();
    this.root.removeFromParent();
    this.entries.clear();
    for (const resource of [
      this.orange,
      this.blue,
      this.teamOrange,
      this.selected,
      this.legal,
      this.ring,
      this.square,
      this.aimGeometry,
      this.guideDotGeometry,
      this.guideMaterial,
      this.ballGeometry,
    ])
      resource.dispose();
  }
}
