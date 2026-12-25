import * as THREE from "three";
import { groundHeight, groundRelief, planGround, type RoomLayout } from "@gammyverse/shared";
import { boxModelFor } from "../../assets/boxModels/boxModels";
import type { NameRect } from "../people/nameLayout";
import { BoxModelInstances, type PropProxy } from "../props/boxModelInstances";
import { Backdrop } from "./backdrop";
import { GrassTufts } from "./grassTufts";
import { HouseRoofs, type DoorSign } from "./houseRoofs";
import { findHouses, buildingAt, houseDoors, type House, type HouseDoor } from "./houses";
import { signFace } from "./roofShapes";
import { crossesWall, SightLines, sightWalls, type SightWall } from "./sightLines";
import { MOODS, skyMood, type SkyMood } from "./skyMood";
import { stepEdgeMesh } from "./stepEdges";
import { houseFronts, meadowPlants, type Extra } from "./surroundings";
import type { FirstPersonShows } from "./viewRules";

const MOOD_CHECK_MS = 500;
/** While one looks from above, a missing part is made at most this often, so that no single frame gets long. */
const BUILD_EVERY_MS = 220, BUILD_FROM_MS = 1500;
/** People in another house have a name when they are this near or in the middle of the look. */
const THROUGH_DOOR_NEAR_M = 4, LOOKED_AT_COS = Math.cos((4 * Math.PI) / 180);
const SIGN_SEEN_M = 24;
/** The middle of a plant this near to the eyes: its leaves would fill the picture. A bed of flowers is one metre wide. */
const PLANT_TOO_NEAR_M = 1.15, PLANT = /flower|bush|plant|tree|hedge/;

type Point = { x: number; z: number };
export type EyeLevelWorldSetting = {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; layout: RoomLayout | null; mapOffset: Point; size: { width: number; depth: number };
  /** Painted maps have sky, hills and roofs of their own. */
  painted: boolean; lights: THREE.Object3D | null; reduceMotion: boolean;
};

/** What of the world is made for the eyes of somebody who stands in it: sky, far land, roofs, fronts of houses, grass, and the light of the evening. */
export class EyeLevelWorld {
  private readonly sight: SightLines | null;
  private readonly walls: SightWall[];
  private readonly houses: House[];
  private readonly doors: HouseDoor[];
  private backdrop: Backdrop | null = null;
  private roofs: HouseRoofs | null = null;
  private tufts: GrassTufts | null = null;
  private edges: THREE.Mesh | null = null;
  private readonly extras = new THREE.Group();
  private readonly extraModels = new BoxModelInstances(this.extras);
  private readonly plants: PropProxy[] = [];
  /** What is not made yet, the next one last. */
  private readonly toMake: (() => void)[];
  private firstFrameMs: number | null = null;
  private lastMadeMs = 0;
  private mood: SkyMood = "day";
  private moodCheckedAtMs = -Infinity;
  private readonly untinted = new Map<THREE.Light, { colour: THREE.Color; intensity: number }>();
  private readonly dayHaze = new THREE.Color();
  private readonly look = new THREE.Vector3();
  private readonly prefersDark = typeof window === "undefined" ? null : window.matchMedia("(prefers-color-scheme: dark)");

  constructor(private readonly setting: EyeLevelWorldSetting) {
    const { layout, painted } = setting, map = painted ? layout : null;
    this.sight = map ? new SightLines(map) : null;
    this.walls = map ? sightWalls(map) : [];
    this.houses = map ? findHouses(map) : [];
    this.doors = map ? houseDoors(map, this.houses) : [];
    this.toMake = map ? this.parts(map) : [];
  }

  private parts(layout: RoomLayout): (() => void)[] {
    const { scene, size, mapOffset } = this.setting, atMap = (extra: Extra) => new THREE.Vector3(extra.x + mapOffset.x, extra.y, extra.z + mapOffset.z);
    const placed = (extras: readonly Extra[]) => extras.flatMap((extra, i) => { const model = boxModelFor(extra.asset); return model ? [this.extraModels.add(model, atMap(extra), extra.rotation, `extra-${extra.asset}-${i}`)] : []; });
    this.extras.name = "Fronts of houses and meadow";
    scene.add(this.extras);
    return [
      () => { placed(meadowPlants(size, groundHeight(layout))); },
      () => { this.plants.push(...placed(houseFronts(layout, this.houses, this.doors))); },
      () => { const plan = planGround(layout); this.edges = stepEdgeMesh(plan, groundRelief(plan)); if (this.edges) scene.add(this.edges); },
      () => { scene.add((this.tufts = new GrassTufts(layout, mapOffset)).root); this.tufts.root.visible = false; },
      () => { scene.add((this.roofs = new HouseRoofs(this.houses, this.doors, mapOffset)).root); this.roofs.show(0); },
      () => this.paintOn(),
      () => { scene.add((this.backdrop = new Backdrop(size.width, size.depth)).root); this.backdrop.root.visible = false; },
    ];
  }
  /** One picture of the far land per turn. */
  private paintOn(): void { if (this.backdrop!.prepare(this.mood)) this.toMake.push(() => this.paintOn()); }

  /** `map2d` and `editing` show the map as it is stored. */
  frame({ shows, map2d, editing, nowMs }: { shows: FirstPersonShows; map2d: boolean; editing: boolean; nowMs: number }): void {
    if (!this.setting.painted) return;
    const { camera, reduceMotion } = this.setting, seen = !map2d && !editing;
    this.make(shows.backdrop, nowMs);
    if (nowMs - this.moodCheckedAtMs > MOOD_CHECK_MS) {
      this.moodCheckedAtMs = nowMs;
      this.mood = skyMood(document.documentElement.dataset.appTheme, Boolean(this.prefersDark?.matches));
    }
    // One world: whoever goes from one view to the other stays in the same time of day.
    this.tint(seen ? this.mood : "day");
    this.extras.visible = seen;
    if (this.edges) this.edges.visible = seen;
    if (this.backdrop) {
      this.backdrop.root.visible = shows.backdrop;
      if (shows.backdrop) this.backdrop.frame({ camera: camera.position, mood: this.mood, seconds: nowMs / 1000, still: reduceMotion });
    }
    if (this.roofs) { this.roofs.show(shows.roofs); this.roofs.setMood(this.mood); }
    if (this.tufts) { this.tufts.root.visible = shows.bigNames; if (shows.bigNames) this.tufts.frame(camera.position); }
  }

  /** Makes what is missing: all of it when somebody looks, one part at a time before. */
  private make(now: boolean, nowMs: number): void {
    this.firstFrameMs ??= nowMs;
    if (!now && (nowMs - this.firstFrameMs < BUILD_FROM_MS || nowMs - this.lastMadeMs < BUILD_EVERY_MS)) return;
    this.lastMadeMs = nowMs;
    do this.toMake.pop()?.(); while (now && this.toMake.length);
  }

  /** Whether a wall is between the eyes and somebody. */
  behindWall(id: string, person: Point, nowMs: number): boolean {
    return this.sight?.hidden(id, this.onMap(this.setting.camera.position), this.onMap(person), nowMs) ?? false;
  }

  /** Whether the name of somebody is left out: behind a wall, or in another house, neither near nor looked at. */
  nameHidden(id: string, person: Point, nowMs: number): boolean {
    if (this.behindWall(id, person, nowMs)) return true;
    const { camera } = this.setting, away = Math.hypot(person.x - camera.position.x, person.z - camera.position.z);
    if (away < THROUGH_DOOR_NEAR_M || !this.houses.length) return false;
    const theirs = buildingAt(this.houses, this.onMap(person));
    if (theirs < 0 || theirs === buildingAt(this.houses, this.onMap(camera.position))) return false;
    camera.getWorldDirection(this.look);
    const flat = Math.hypot(this.look.x, this.look.z) || 1;
    return ((person.x - camera.position.x) * this.look.x + (person.z - camera.position.z) * this.look.z) / (away * flat) < LOOKED_AT_COS;
  }

  /** Where the door signs are in the picture, so that names leave them free. */
  signRects({ widthPx, heightPx }: { widthPx: number; heightPx: number }): NameRect[] {
    const { camera, mapOffset } = this.setting, eyes = this.onMap(camera.position), corner = new THREE.Vector3();
    return (this.roofs?.signs ?? []).flatMap((sign: DoorSign): NameRect[] => {
      const face = signFace(sign.door, sign.widthM), before = { x: sign.door.x + face.normal[0] * 0.5, z: sign.door.z + face.normal[2] * 0.5 }, away = Math.hypot(before.x - eyes.x, before.z - eyes.z);
      if (away > SIGN_SEEN_M || (eyes.x - before.x) * face.normal[0] + (eyes.z - before.z) * face.normal[2] <= 0 || crossesWall(eyes, before, this.walls)) return [];
      const seen = face.corners.map(([x, y, z]) => corner.set(x + mapOffset.x, y, z + mapOffset.z).project(camera).clone());
      if (seen.some((point) => point.z > 1)) return [];
      const xs = seen.map((point) => (point.x + 1) * 0.5 * widthPx), ys = seen.map((point) => (1 - point.y) * 0.5 * heightPx), leftPx = Math.min(...xs), topPx = Math.min(...ys);
      return [{ leftPx, topPx, widthPx: Math.max(...xs) - leftPx, heightPx: Math.max(...ys) - topPx }];
    });
  }

  /** Plants right before the camera or the own head are left out, also those among the `props` of the map. */
  clearEyes(props: readonly THREE.Object3D[], eyes: Point, atEyes: boolean): void {
    const { position } = this.setting.camera, before = (plant: Point) => Math.min(Math.hypot(plant.x - position.x, plant.z - position.z), Math.hypot(plant.x - eyes.x, plant.z - eyes.z)) < PLANT_TOO_NEAR_M;
    for (const plants of [this.plants, props]) for (const plant of plants) {
      const near = atEyes && before(plant.position) && PLANT.test(String(plant.userData.boxModelId));
      if (near && plant.visible) { plant.visible = false; plant.userData.beforeEyes = true; }
      else if (!near && plant.userData.beforeEyes) { plant.visible = true; plant.userData.beforeEyes = false; }
    }
  }

  dispose(): void {
    this.tint("day");
    this.toMake.length = 0;
    this.backdrop?.dispose();
    this.roofs?.dispose();
    this.tufts?.dispose();
    if (this.edges) { this.edges.geometry.dispose(); (this.edges.material as THREE.Material).dispose(); this.edges.removeFromParent(); }
    this.extraModels.dispose();
    this.extras.removeFromParent();
  }

  private onMap({ x, z }: Point): Point { const { mapOffset } = this.setting; return { x: x - mapOffset.x, z: z - mapOffset.z }; }

  /** Evening light on everything the lights of the map reach, and the haze in the colour of the evening. */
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
}
