import * as THREE from "three";
import { characterLook, shortestAngleDelta, type KenneyBlasterId, type ActivitySnapshot } from "@gammyverse/shared";
import { hasCameraMovement, rotateFirstPersonAim } from "../camera/cameraInput";
import type { CameraPose } from "../camera/cameraPose";
import type { CameraMode } from "../camera/cameraState";
import { FPP_FOV_DEG, FPP_INITIAL_PITCH_DEG } from "../camera/constants";
import type { NameCandidate } from "../people/nameLayout";
import type { PlacedTag } from "../people/nameTags3d";
import type { BlasterModels } from "../weapons/blasterModels";
import { easeEyeLevel, easeKeyTurn, easeTurnTo } from "./comfort";
import { arrangeEyeLevelNames, type EyeLevelName } from "./eyeLevelNames";
import { EyeLevelWorld, type EyeLevelWorldSetting } from "./eyeLevelWorld";
import { eyeHeightM, inOwnHead, insideSomebody, stanceOf, stepBackM, type Stance } from "./eyes";
import type { HandsActivity } from "./handPose";
import { FirstPersonHands } from "./hands";
import { easeLookFov, fovForShape } from "./lookZoom";
import { OwnReaction, type FloatingSign } from "./ownReaction";
import { ThingInHand } from "./thingInHand";
import { ToyInHand, type Shot } from "./toyInHand";
import { turnDirection } from "./turning";
import { ViewGlide } from "./viewGlide";
import { firstPersonShows, handsInSight, seesHorizon, type FirstPersonShows } from "./viewRules";
import { lookDownRad, RoomBeforeWalls, type WallRoom } from "./wallRoom";
import { WalkingWay, WAY_TURN_RAD_PER_S } from "./walkingWay";
import { sportsHandPose } from "./sportsHandPose";
import { FootballFeet } from "./FootballFeet";
import { SportsHands } from "./SportsHands";

const RAD = Math.PI / 180;
/** How far the look goes down on a seat, at a desk with a keyboard, and up when lying down. */
const SEATED_PITCH_RAD = -9 * RAD, WORKING_PITCH_RAD = -20 * RAD, LYING_PITCH_RAD = 24 * RAD, STANDING_PITCH_RAD = FPP_INITIAL_PITCH_DEG * RAD;
const PERSON_HALF_WIDTH_M = 0.34, PERSON_HEIGHT_M = 1.55;
const GOLF_VIEW_PITCH_RAD = -20 * RAD;
const FOOTBALL_VIEW_PITCH_RAD = -18 * RAD;
const TABLE_VIEW_PITCH_RAD = -12 * RAD;
/** Under the chin of a standing and of a sitting figure, over their feet or their seat. */
export const CHIN_STANDING_M = 0.65, CHIN_SITTING_M = 0.45;
const NO_ROOM: WallRoom = { backM: 0, near: 0 };

type Place = { x: number; y: number; z: number };
/** What the room knows about the own person. */
export type OwnPerson = { activity: HandsActivity; seatId: string; /** The way one looks on the seat, 0 = south. */ seatFacingRad?: number; characterId: string };
export type FirstPersonSetting = EyeLevelWorldSetting & { yaw: { current: number }; models: BlasterModels };
type FrameFacts = {
  editing: boolean; body: THREE.Object3D | undefined; ownId: string | null; people: ReadonlyMap<string, THREE.Object3D>;
  sports?: readonly ActivitySnapshot[]; sportsNowMs?: number;
  /** Reactions that float over people. */ signs: readonly FloatingSign[]; toyId: KenneyBlasterId | ""; nowMs: number; deltaS: number; aspect: number;
  /** Things of the map, for plants that stand right before the eyes. */ props?: readonly THREE.Object3D[];
};

/**
 * The view through one's own eyes: where they are, how they turn, the hands in front of them, and what of the world is
 * only seen from there. The world hands in what it knows each frame; the rules are in the plain modules beside this one.
 */
export class FirstPersonView {
  readonly toy: ToyInHand;
  readonly hands = new FirstPersonHands();
  readonly world: EyeLevelWorld;
  /** Hands and toy keep their size while the picture comes nearer. */
  private readonly near = new THREE.Group();
  private readonly glide = new ViewGlide();
  private readonly reaction = new OwnReaction();
  private readonly heldThing = new ThingInHand();
  private readonly footballFeet = new FootballFeet();
  private readonly sportsHands = new SportsHands();
  private sporting = false;
  private drivingKart = false;
  private tablePitchRad: number | undefined;
  private tableCourtId: string | undefined;
  private readonly walls: RoomBeforeWalls | null;
  private readonly way = new WalkingWay();
  private pitchRad = STANDING_PITCH_RAD;
  private keyTurn = 0;
  private levelM: number | null = null;
  private seatId = "";
  private turnTo: number | null = null;
  private own: OwnPerson = { activity: { motion: "stand" }, seatId: "", characterId: "" };
  private stance: Stance = "standing";
  private mode: CameraMode | null = null;
  private lastPose: CameraPose | null = null;
  private room = NO_ROOM;
  private fovDeg: number | null = null;
  /** The eyes in the own head, before they step back from a wall. */
  private readonly eyes = new THREE.Vector3();
  private leftFromM = 0;
  private shows: FirstPersonShows | null = null;
  private readonly named = new Map<string, { feet: THREE.Vector3; overHeadM: number; seated: boolean }>();
  private readonly probe = new THREE.Vector3();
  private readonly vehicleBox = new THREE.Box3();
  private vehicle: { root: THREE.Object3D; topM: number } | null = null;

  constructor(private readonly setting: FirstPersonSetting) {
    this.toy = new ToyInHand(setting.models);
    this.walls = setting.layout ? new RoomBeforeWalls(setting.layout) : null;
    this.world = new EyeLevelWorld(setting);
    this.near.add(this.hands.root, this.toy.root, this.footballFeet.root);
    setting.camera.add(this.near);
  }

  get pitch(): number { return this.pitchRad; }

  /** Turns the look, by mouse or finger. */
  look(deltaXPx: number, deltaYPx: number, radPerPx: number): void {
    // A nearer picture turns more slowly, so that a sign does not jump out of it.
    const aim = rotateFirstPersonAim(this.setting.yaw.current, this.pitchRad, deltaXPx, deltaYPx, radPerPx * ((this.fovDeg ?? FPP_FOV_DEG) / FPP_FOV_DEG));
    this.setting.yaw.current = aim.yawRad;
    this.pitchRad = aim.pitchRad;
    this.turnTo = null;
    this.way.leaveAlone();
  }

  /** Called for the own person when the world draws all people. */
  follow(own: OwnPerson): void { this.own = own; }

  /** Look down at the table on entry, then keep mouse look until leaving. */
  prepareSportView(mode: CameraMode, states: readonly ActivitySnapshot[], sessionId: string | null) {
    this.drivingKart = mode === "fpp" && states.some(state => state.kart && state.players.some(player => player.sessionId === sessionId));
    const court = mode === "fpp" && sessionId ? states.find(state => (state.kind === "pingpong" || state.kind === "golf" || state.kind === "football") && state.players.some(player => player.sessionId === sessionId)) : undefined;
    if (court) {
      if (!this.tableCourtId) this.tablePitchRad = this.pitchRad;
      if (this.tableCourtId !== court.propId) this.pitchRad = court.kind === "football" ? FOOTBALL_VIEW_PITCH_RAD : court.kind === "golf" ? GOLF_VIEW_PITCH_RAD : TABLE_VIEW_PITCH_RAD;
      this.tableCourtId = court.propId;
    } else if (this.tablePitchRad !== undefined) {
      this.pitchRad = this.tablePitchRad;
      this.tablePitchRad = this.tableCourtId = undefined;
    }
  }

  /** Before the camera is set: turning by keys, and the height of the eyes over the place of the own figure. */
  beforeCamera({ active, body, keys, vehicle, deltaS, zoom = 0 }: { active: boolean; body: Place | undefined; keys: ReadonlySet<string> | undefined; vehicle: THREE.Object3D | undefined; deltaS: number; /** Step of the nearer picture. */ zoom?: number }): number {
    const { seatId, seatFacingRad, activity } = this.own, driving = Boolean(vehicle), { yaw, reduceMotion } = this.setting;
    this.stance = stanceOf({ driving, lying: activity.motion === "sleep", seated: Boolean(seatId) });
    const height = eyeHeightM(this.stance, vehicle && body ? this.vehicleTop(vehicle) - body.y : 0);
    if (body) this.eyes.set(body.x, body.y + height, body.z);
    if (!active || !body) { this.levelM = null; this.keyTurn = 0; this.seatId = ""; this.turnTo = null; this.fovDeg = null; this.way.reset(); this.walls?.reset(); return height; }
    if (seatId !== this.seatId) {
      this.seatId = seatId;
      this.turnTo = seatId && seatFacingRad !== undefined ? seatFacingRad + Math.PI : null;
      this.pitchRad = !seatId ? STANDING_PITCH_RAD : this.stance === "lying" ? LYING_PITCH_RAD : activity.working ? WORKING_PITCH_RAD : SEATED_PITCH_RAD;
    }
    const direction = keys ? turnDirection(keys, driving) : 0;
    this.keyTurn = easeKeyTurn(this.keyTurn, direction, deltaS, reduceMotion);
    if (direction) { this.turnTo = null; this.way.leaveAlone(); }
    yaw.current -= this.keyTurn * deltaS;
    const alongWay = this.way.step(body, Boolean(keys && hasCameraMovement(keys)), yaw.current, deltaS);
    if (this.turnTo !== null) {
      const turn = easeTurnTo(yaw.current, this.turnTo, deltaS, reduceMotion);
      yaw.current = turn.yawRad;
      if (turn.done) this.turnTo = null;
    } else if (alongWay !== null) yaw.current = easeTurnTo(yaw.current, alongWay, deltaS, false, WAY_TURN_RAD_PER_S).yawRad;
    this.levelM = easeEyeLevel(this.levelM, body.y + height, deltaS);
    this.eyes.y = this.levelM;
    this.fovDeg = easeLookFov(this.fovDeg, zoom, deltaS, reduceMotion);
    const { mapOffset } = this.setting, atWall = this.stance === "standing" || this.stance === "sitting";
    this.room = atWall && this.walls ? this.walls.step({ x: body.x - mapOffset.x, z: body.z - mapOffset.z }, yaw.current, deltaS, reduceMotion) : NO_ROOM;
    return this.levelM - body.y;
  }

  /** The pose to show: on the way from one view to the other a short glide. `cut` for a new room or less motion. */
  throughGlide(wanted: CameraPose, mode: CameraMode, deltaS: number, cut: boolean): CameraPose {
    const pose = mode === "fpp" && !this.drivingKart ? this.ownPose(wanted) : wanted, last = this.mode;
    const changed = last !== null && last !== mode, betweenViews = changed && (mode === "fpp" || last === "fpp") && mode !== "map2d" && last !== "map2d";
    if (cut || (changed && !betweenViews)) this.glide.stop();
    else if (betweenViews && this.lastPose) { this.glide.start(this.lastPose); this.leftFromM = mode === "fpp" ? 0 : this.lastPose.position.distanceTo(this.eyes); }
    const shown = this.glide.apply(pose, deltaS), { camera } = this.setting;
    if (camera.fov !== shown.fov) { camera.fov = shown.fov; camera.updateProjectionMatrix(); }
    this.mode = mode;
    this.lastPose = { position: shown.position.clone(), lookAt: shown.lookAt.clone(), fov: shown.fov };
    return shown;
  }

  /** The eyes a little back from what is right before them: a wall, or the table. */
  private ownPose({ position, lookAt }: CameraPose): CameraPose {
    const { yaw } = this.setting, back = Math.max(this.room.backM, stepBackM(this.stance)), pitch = this.shownPitch();
    this.probe.set(Math.sin(yaw.current), 0, Math.cos(yaw.current));
    const place = position.clone().addScaledVector(this.probe, back), ahead = lookAt.distanceTo(position);
    return { position: place, lookAt: place.clone().add(this.lookingWay(pitch).multiplyScalar(ahead)), fov: fovForShape(this.fovDeg ?? FPP_FOV_DEG, this.setting.camera.aspect) };
  }
  private shownPitch(): number { return this.pitchRad - (this.stance === "standing" ? lookDownRad(this.room.near, this.pitchRad) : 0); }
  private lookingWay(pitch: number): THREE.Vector3 { const yaw = this.setting.yaw.current; return new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); }

  /** After the camera is set: what is seen now. Hides the own body and whoever stands in the camera. */
  frame({ editing, body, ownId, people, signs, toyId, nowMs, deltaS, aspect, props = [], sports = [], sportsNowMs = nowMs }: FrameFacts): FirstPersonShows {
    const { camera, reduceMotion } = this.setting, seconds = nowMs / 1000, way = camera.getWorldDirection(this.probe);
    const sport = sports.find(state => (state.kind === "kart" || state.kind === "tennis" || state.kind === "badminton" || state.kind === "basketball" || state.kind === "pingpong" || state.kind === "golf" || state.kind === "football") && state.players.some(player => player.sessionId === ownId));
    const sportsPose = sportsHandPose(sport, ownId, sportsNowMs, reduceMotion);
    this.sporting = Boolean(sportsPose || sport?.football || sport?.kart);
    if (this.sporting) toyId = "";
    const shows = firstPersonShows({
      firstPerson: this.mode === "fpp", editing, map2d: this.mode === "map2d", glide: this.glide.done, stance: this.stance, toy: toyId !== "",
      inHead: Boolean(body) && inOwnHead(camera.position, this.eyes, this.mode === "fpp" ? this.room.backM : this.leftFromM), horizon: seesHorizon(Math.asin(-way.y), camera.fov),
    });
    if (body && !shows.ownBody) body.visible = false;
    // Nobody is looked at from inside their head, neither in the view nor on the way there and back.
    if (shows.bigNames || this.glide.done !== null) for (const person of people.values()) if (person !== body && insideSomebody(camera.position, person.position)) person.visible = false;
    if (shows.hands || shows.toy) { const look = characterLook(this.own.characterId); this.hands.wear(look); this.toy.wear(look); }
    this.toy.take(toyId);
    this.toy.frame(nowMs, shows.toy);
    const gesture = this.own.activity.gesture ?? this.reaction.gesture(signs, ownId, nowMs), activity = gesture ? { ...this.own.activity, gesture } : this.own.activity;
    const { seatFacingRad } = this.own, fromTableRad = this.stance === "sitting" && seatFacingRad !== undefined ? shortestAngleDelta(this.setting.yaw.current, seatFacingRad + Math.PI) : null;
    const inSight = handsInSight({ pitchRad: this.pitchRad, fromTableRad, gesturing: Boolean(gesture || activity.handRaised || activity.dancing) });
    this.heldThing.update(this.hands, activity, seconds, shows.hands && !shows.toy && !sportsPose);
    if (sportsPose) this.hands.hold(this.sportsHands.equipment(sportsPose));
    else if (this.hands.holding && (this.sportsHands.putter.parent || this.sportsHands.racket.parent || this.sportsHands.paddle.parent || this.sportsHands.ball.parent)) this.hands.hold(null);
    this.hands.frame({ activity, seconds, deltaS, aspect, still: reduceMotion, visible: shows.hands && !sport?.football && !sport?.kart, sunk: !sportsPose && !inSight, rightHand: !shows.toy, pose: sportsPose?.hands });
    const nearer = Math.tan((camera.fov * RAD) / 2) / Math.tan((FPP_FOV_DEG * RAD) / 2);
    this.near.scale.set(nearer, nearer, 1);
    this.footballFeet.frame(sport, ownId, sportsNowMs, shows.hands && !editing);
    this.world.frame({ shows, map2d: this.mode === "map2d", editing, nowMs });
    this.world.clearEyes(props, this.eyes, shows.bigNames && this.glide.done === null);
    this.shows = shows;
    return shows;
  }

  /** Whether the name of somebody is not worth showing: behind a wall, or in another house and not near. Only asked at eye level. */
  nameHidden(id: string, person: Place, nowMs: number): boolean {
    return Boolean(this.shows?.wallsHideNames) && this.world.nameHidden(id, person, nowMs);
  }

  /** Remembers where somebody is, for the arrangement of the names. @returns how high the name floats over the feet. */
  nameHeight(id: string, feet: Place, overHeadM: number, seated: boolean): number {
    if (this.shows?.bigNames) this.named.set(id, { feet: new THREE.Vector3(feet.x, feet.y, feet.z), overHeadM, seated });
    return overHeadM;
  }

  /** Places the names at eye level. */
  readonly arrangeNames = (names: readonly NameCandidate[], view: { widthPx: number; heightPx: number }): PlacedTag[] => {
    const { camera } = this.setting, onScreen = (x: number, y: number, z: number) => (1 - this.probe.set(x, y, z).project(camera).y) * 0.5 * view.heightPx;
    const known = names.flatMap((name): EyeLevelName[] => {
      const person = this.named.get(name.sessionId);
      if (!person) return [];
      const { feet: { x, y, z }, overHeadM, seated } = person;
      return [{ ...name, seated, distanceM: Math.hypot(camera.position.x - x, camera.position.z - z), headTopPx: onScreen(x, y + overHeadM, z), chinPx: onScreen(x, y + (seated ? CHIN_SITTING_M : CHIN_STANDING_M), z) }];
    });
    this.named.clear();
    return arrangeEyeLevelNames(known, view, this.world.signRects(view));
  };

  /** Who stands under the pointer. Coordinates run from -1 to 1. */
  personAt(x: number, y: number, people: ReadonlyMap<string, THREE.Object3D>, ownId: string | null, nowMs: number): string | null {
    const { camera } = this.setting, side = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), point = new THREE.Vector3();
    let found: { id: string; distance: number } | null = null;
    for (const [id, person] of people) {
      if (id === ownId || !person.visible) continue;
      const feet = point.copy(person.position).project(camera).clone(), head = point.copy(person.position).setY(person.position.y + PERSON_HEIGHT_M).project(camera).clone();
      const edge = point.copy(person.position).addScaledVector(side, PERSON_HALF_WIDTH_M).project(camera), distance = person.position.distanceTo(camera.position);
      if (feet.z > 1 || Math.abs(x - feet.x) > Math.abs(edge.x - feet.x) || y < feet.y || y > head.y || this.world.behindWall(id, person.position, nowMs)) continue;
      if (!found || distance < found.distance) found = { id, distance };
    }
    return found?.id ?? null;
  }

  /** Plays with the toy; null while there is none or it still rests. */
  play(nowMs: number, scenery: THREE.Object3D, people: ReadonlyMap<string, THREE.Object3D>, ownId: string | null): Shot | null {
    if (this.sporting) return null;
    const { camera } = this.setting;
    // A click can come between two frames, so the camera first turns to where one looks now. It aims from the own head, also when the eyes stepped back from a wall.
    camera.position.copy(this.eyes);
    camera.lookAt(this.probe.copy(this.eyes).add(this.lookingWay(this.shownPitch())));
    return this.toy.play(camera, nowMs, scenery, people, ownId);
  }

  dispose(): void {
    this.world.dispose();
    this.hands.dispose();
    this.sportsHands.dispose();
    this.footballFeet.dispose();
    this.toy.dispose();
    this.near.removeFromParent();
  }

  /** Top of a vehicle in the world; its shape is measured once. */
  private vehicleTop(root: THREE.Object3D): number {
    if (this.vehicle?.root !== root) {
      this.vehicleBox.setFromObject(root);
      if (this.vehicleBox.isEmpty()) return root.position.y;
      this.vehicle = { root, topM: this.vehicleBox.max.y - root.position.y };
    }
    return root.position.y + this.vehicle.topM;
  }
}
