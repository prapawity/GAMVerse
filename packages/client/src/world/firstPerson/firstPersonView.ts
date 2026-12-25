import * as THREE from "three";
import { characterLook, type KenneyBlasterId, type RoomLayout } from "@gammyverse/shared";
import { rotateFirstPersonAim } from "../camera/cameraInput";
import type { CameraPose } from "../camera/cameraPose";
import type { CameraMode } from "../camera/cameraState";
import { FPP_INITIAL_PITCH_DEG } from "../camera/constants";
import type { BlasterModels } from "../weapons/blasterModels";
import { Backdrop } from "./backdrop";
import { easeEyeLevel, easeKeyTurn, easeTurnTo } from "./comfort";
import { atOwnEyes, eyeHeightM, insideSomebody, stanceOf, type Stance } from "./eyes";
import type { HandsActivity } from "./handPose";
import { FirstPersonHands } from "./hands";
import { HouseRoofs } from "./houseRoofs";
import { SightLines } from "./sightLines";
import { MOODS, skyMood, type SkyMood } from "./skyMood";
import { OwnReaction, type FloatingSign } from "./ownReaction";
import { ToyInHand, type Shot } from "./toyInHand";
import { turnDirection } from "./turning";
import { ViewGlide } from "./viewGlide";
import { firstPersonShows, nameHeightM, type FirstPersonShows } from "./viewRules";

/** Turning somebody's look towards the table, or up when lying down. */
const SEATED_PITCH_RAD = THREE.MathUtils.degToRad(-11), LYING_PITCH_RAD = THREE.MathUtils.degToRad(24);
const PERSON_HALF_WIDTH_M = 0.34, PERSON_HEIGHT_M = 1.55, MOOD_CHECK_MS = 500, POINT_S = 1.4;

type Place = { x: number; y: number; z: number };
/** What the room knows about the own person. */
export type OwnPerson = { activity: HandsActivity; seatId: string; /** The way one looks on the seat, 0 = south. */ seatFacingRad?: number; characterId: string };
type Setting = {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; layout: RoomLayout | null; mapOffset: { x: number; z: number }; size: { width: number; depth: number };
  /** Painted maps have sky, hills and roofs of their own. */
  painted: boolean; lights: THREE.Object3D | null; reduceMotion: boolean; yaw: { current: number }; models: BlasterModels;
};

/**
 * The view through one's own eyes: where they are, how they turn, the hands in front of them, and what of the world is
 * only seen from there. The world hands in what it knows each frame; the rules are in the plain modules beside this one.
 */
export class FirstPersonView {
  readonly toy: ToyInHand;
  readonly hands = new FirstPersonHands();
  private readonly glide = new ViewGlide();
  private readonly reaction = new OwnReaction();
  private readonly sight: SightLines | null;
  private backdrop: Backdrop | null = null;
  private roofs: HouseRoofs | null = null;
  private pitchRad = THREE.MathUtils.degToRad(FPP_INITIAL_PITCH_DEG);
  private keyTurn = 0;
  private levelM: number | null = null;
  private seatId = "";
  private turnTo: number | null = null;
  private own: OwnPerson = { activity: { motion: "stand" }, seatId: "", characterId: "" };
  private stance: Stance = "standing";
  private lastMode: CameraMode | null = null;
  private lastPose: CameraPose | null = null;
  private shows: FirstPersonShows | null = null;
  private mood: SkyMood = "day";
  private moodCheckedAtMs = Number.NEGATIVE_INFINITY;
  private pointingSinceMs = Number.NEGATIVE_INFINITY;
  private readonly untinted = new Map<THREE.Light, { colour: THREE.Color; intensity: number }>();
  private readonly dayHaze = new THREE.Color();
  private readonly probe = new THREE.Vector3();
  private readonly vehicleBox = new THREE.Box3();
  private vehicle: { root: THREE.Object3D; topM: number } | null = null;
  private readonly prefersDark = typeof window === "undefined" ? null : window.matchMedia("(prefers-color-scheme: dark)");

  constructor(private readonly setting: Setting) {
    this.toy = new ToyInHand(setting.models);
    this.sight = setting.painted && setting.layout ? new SightLines(setting.layout) : null;
    setting.camera.add(this.hands.root, this.toy.root);
  }

  get pitch(): number { return this.pitchRad; }

  /** Turns the look, by mouse or finger. */
  look(deltaXPx: number, deltaYPx: number, radPerPx: number): void {
    const aim = rotateFirstPersonAim(this.setting.yaw.current, this.pitchRad, deltaXPx, deltaYPx, radPerPx);
    this.setting.yaw.current = aim.yawRad;
    this.pitchRad = aim.pitchRad;
    this.turnTo = null;
  }

  /** Called for the own person when the world draws all people. */
  follow(own: OwnPerson): void { this.own = own; }

  /** Before the camera is set: turning by keys, and the height of the eyes over the place of the own figure. */
  beforeCamera({ active, body, keys, vehicle, deltaS }: { active: boolean; body: Place | undefined; keys: ReadonlySet<string> | undefined; vehicle: THREE.Object3D | undefined; deltaS: number }): number {
    const { seatId, seatFacingRad, activity } = this.own, driving = Boolean(vehicle), { yaw, reduceMotion } = this.setting;
    this.stance = stanceOf({ driving, lying: activity.motion === "sleep", seated: Boolean(seatId) });
    const height = eyeHeightM(this.stance, vehicle && body ? this.vehicleTop(vehicle) - body.y : 0);
    if (!active || !body) { this.levelM = null; this.keyTurn = 0; this.seatId = ""; this.turnTo = null; return height; }
    if (seatId !== this.seatId) {
      this.seatId = seatId;
      this.turnTo = seatId && seatFacingRad !== undefined ? seatFacingRad + Math.PI : null;
      this.pitchRad = seatId ? (this.stance === "lying" ? LYING_PITCH_RAD : SEATED_PITCH_RAD) : THREE.MathUtils.degToRad(FPP_INITIAL_PITCH_DEG);
    }
    const direction = keys ? turnDirection(keys, driving) : 0;
    this.keyTurn = easeKeyTurn(this.keyTurn, direction, deltaS, reduceMotion);
    if (direction) this.turnTo = null;
    yaw.current -= this.keyTurn * deltaS;
    if (this.turnTo !== null) {
      const turn = easeTurnTo(yaw.current, this.turnTo, deltaS, reduceMotion);
      yaw.current = turn.yawRad;
      if (turn.done) this.turnTo = null;
    }
    this.levelM = easeEyeLevel(this.levelM, body.y + height, deltaS);
    return this.levelM - body.y;
  }

  /** The pose to show: on the way from one view to the other a short glide. `cut` for a new room or less motion. */
  throughGlide(pose: CameraPose, mode: CameraMode, deltaS: number, cut: boolean): CameraPose {
    const changed = this.lastMode !== null && this.lastMode !== mode, betweenViews = changed && (mode === "fpp" || this.lastMode === "fpp") && mode !== "map2d" && this.lastMode !== "map2d";
    if (cut || (changed && !betweenViews)) this.glide.stop();
    else if (betweenViews && this.lastPose) this.glide.start(this.lastPose);
    const shown = this.glide.apply(pose, deltaS), { camera } = this.setting;
    if (camera.fov !== shown.fov) { camera.fov = shown.fov; camera.updateProjectionMatrix(); }
    this.lastMode = mode;
    this.lastPose = { position: shown.position.clone(), lookAt: shown.lookAt.clone(), fov: shown.fov };
    return shown;
  }

  /** After the camera is set: what is seen now. Hides the own body and whoever stands in the camera. */
  frame({ eye, editing, body, ownId, people, signs, toyId, nowMs, deltaS, aspect }: {
    /** Where the eyes are at the end of a glide. */ eye: THREE.Vector3 | null; editing: boolean; body: THREE.Object3D | undefined; ownId: string | null; people: Iterable<THREE.Object3D>; /** Reactions that float over people. */ signs: readonly FloatingSign[]; toyId: KenneyBlasterId | ""; nowMs: number; deltaS: number; aspect: number;
  }): FirstPersonShows {
    const { camera, reduceMotion } = this.setting, firstPerson = eye !== null, atEyes = firstPerson && atOwnEyes(camera.position, eye), seconds = nowMs / 1000;
    const shows = firstPersonShows({ firstPerson, editing, map2d: this.lastMode === "map2d", gliding: this.glide.active, atEyes, stance: this.stance, toy: toyId !== "" });
    if (body && !shows.ownBody) body.visible = false;
    if (atEyes) for (const person of people) if (person !== body && insideSomebody(camera.position, person.position)) person.visible = false;
    if (shows.hands || shows.toy) { const look = characterLook(this.own.characterId); this.hands.wear(look); this.toy.wear(look); }
    this.toy.take(toyId);
    this.toy.frame(nowMs, shows.toy);
    const pointing = (nowMs - this.pointingSinceMs) / 1000, gesture = pointing < POINT_S ? { id: "point", elapsedS: pointing } : this.own.activity.gesture ?? this.reaction.gesture(signs, ownId, nowMs);
    this.hands.frame({ activity: gesture ? { ...this.own.activity, gesture } : this.own.activity, seconds, deltaS, aspect, still: reduceMotion, visible: shows.hands, rightHand: !shows.toy });
    this.showWorld(shows, nowMs, seconds);
    this.shows = shows;
    return shows;
  }

  /** Whether the name of somebody is hidden by a wall. Only asked at eye level. */
  nameHidden(id: string, person: Place, nowMs: number): boolean {
    const { camera, mapOffset } = this.setting;
    if (!this.shows?.roofs || !this.sight) return false;
    return this.sight.hidden(id, { x: camera.position.x - mapOffset.x, z: camera.position.z - mapOffset.z }, { x: person.x - mapOffset.x, z: person.z - mapOffset.z }, nowMs);
  }

  /** How high the name of somebody floats over their feet. */
  nameHeight(feet: Place, overHeadM: number): number {
    return this.shows?.bigNames ? nameHeightM(overHeadM, this.probe.set(feet.x, feet.y + overHeadM, feet.z).project(this.setting.camera).y) : overHeadM;
  }

  /** Who stands under the pointer; the hand points at them. Coordinates run from -1 to 1. */
  personAt(x: number, y: number, people: ReadonlyMap<string, THREE.Object3D>, ownId: string | null, nowMs: number): string | null {
    const { camera } = this.setting, side = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), point = new THREE.Vector3();
    let found: { id: string; distance: number } | null = null;
    for (const [id, person] of people) {
      if (id === ownId || !person.visible) continue;
      const feet = point.copy(person.position).project(camera).clone(), head = point.copy(person.position).setY(person.position.y + PERSON_HEIGHT_M).project(camera).clone();
      const edge = point.copy(person.position).addScaledVector(side, PERSON_HALF_WIDTH_M).project(camera), distance = person.position.distanceTo(camera.position);
      if (feet.z > 1 || Math.abs(x - feet.x) > Math.abs(edge.x - feet.x) || y < feet.y || y > head.y || this.nameHidden(id, person.position, nowMs)) continue;
      if (!found || distance < found.distance) found = { id, distance };
    }
    if (found) this.pointingSinceMs = nowMs;
    return found?.id ?? null;
  }

  /** Plays with the toy; null while there is none or it still rests. */
  play(nowMs: number, scenery: THREE.Object3D, people: ReadonlyMap<string, THREE.Object3D>, ownId: string | null): Shot | null {
    const { camera, yaw } = this.setting;
    // A click can come between two frames, so the camera first turns to where one looks now.
    camera.lookAt(camera.position.x - Math.sin(yaw.current) * Math.cos(this.pitchRad), camera.position.y + Math.sin(this.pitchRad), camera.position.z - Math.cos(yaw.current) * Math.cos(this.pitchRad));
    return this.toy.play(camera, nowMs, scenery, people, ownId);
  }

  dispose(): void {
    this.tint("day");
    this.hands.dispose();
    this.toy.dispose();
    this.backdrop?.dispose();
    this.roofs?.dispose();
  }

  private showWorld(shows: FirstPersonShows, nowMs: number, seconds: number): void {
    const { scene, camera, layout, painted, mapOffset, size, reduceMotion } = this.setting;
    if (!painted) return;
    if (shows.backdrop && nowMs - this.moodCheckedAtMs > MOOD_CHECK_MS) {
      this.moodCheckedAtMs = nowMs;
      this.mood = skyMood(document.documentElement.dataset.appTheme, Boolean(this.prefersDark?.matches));
    }
    if (shows.backdrop && !this.backdrop) scene.add((this.backdrop = new Backdrop(size.width, size.depth)).root);
    if (shows.backdrop && !this.roofs && layout) scene.add((this.roofs = new HouseRoofs(layout, mapOffset)).root);
    this.tint(shows.backdrop ? this.mood : "day");
    if (this.backdrop) {
      this.backdrop.root.visible = shows.backdrop;
      if (shows.backdrop) this.backdrop.frame({ camera: camera.position, mood: this.mood, seconds, still: reduceMotion });
    }
    if (this.roofs) { this.roofs.root.visible = shows.roofs; this.roofs.setMood(this.mood); }
  }

  /** Evening light, only while one looks through one's own eyes; from above the map keeps its painted colours. */
  private tint(mood: SkyMood): void {
    const { lights, scene } = this.setting, evening = mood !== "day";
    if (!lights || evening === this.untinted.size > 0) return;
    const fog = scene.fog as THREE.Fog | null;
    if (!evening) {
      for (const [light, { colour, intensity }] of this.untinted) { light.color.copy(colour); light.intensity = intensity; }
      this.untinted.clear();
      fog?.color.copy(this.dayHaze);
      return;
    }
    const { light: { colour, strength }, haze } = MOODS[mood], warm = new THREE.Color(colour);
    lights.traverse((light) => {
      if (!(light instanceof THREE.Light)) return;
      this.untinted.set(light, { colour: light.color.clone(), intensity: light.intensity });
      light.color.multiply(warm);
      light.intensity *= strength;
    });
    if (fog) { this.dayHaze.copy(fog.color); fog.color.set(haze); }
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
