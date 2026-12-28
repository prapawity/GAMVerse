import * as THREE from "three";
import { FAR_RINGS, paintHills, paintMountains, paintTreeRow, ringPath, type FarLayer, type FarRing } from "./farLand";
import { pictureTexture } from "./pictureTexture";
import { MOODS, type SkyMood } from "./skyMood";
import { CLOUD_SHEET, cloudPlaces, paintCloudSheet, paintSky, SKY, type Picture } from "./skyPicture";

/** The sky goes with the eyes, so its distance only has to be beyond the hills. */
const SKY_RADIUS_M = 900, CLOUD_RADIUS_M = 800;
/** A cloud needs a quarter of an hour to cross the view. */
const CLOUD_TURN_RAD_PER_S = 0.0016;
const DRAWN_FIRST = -1000;
const RAD = Math.PI / 180;
const PAINT: Record<FarLayer, (mood: SkyMood) => Picture> = {
  trees: (mood) => paintTreeRow(MOODS[mood].trees), hills: (mood) => paintHills(MOODS[mood].hills), mountains: (mood) => paintMountains(MOODS[mood].mountains),
};

/** Sky, clouds, and three layers of land around the map. Built when somebody first looks through their own eyes. */
export class Backdrop {
  readonly root = new THREE.Group();
  private readonly sky = new THREE.Group();
  private readonly clouds: THREE.Mesh;
  private readonly painted: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; paint: (mood: SkyMood) => Picture; sky: boolean }[] = [];
  private mood: SkyMood | null = null;
  private missing = 0;

  constructor(mapWidthM: number, mapDepthM: number) {
    this.root.name = "Sky and far land";
    const dome = new THREE.SphereGeometry(SKY_RADIUS_M, 48, 20, 0, Math.PI * 2, 0, (SKY.topDeg - SKY.bottomDeg) * RAD);
    const sky = this.layer("sky", dome, (mood) => paintSky(MOODS[mood]), true, THREE.BackSide);
    this.clouds = this.layer("clouds", cloudGeometry(), (mood) => paintCloudSheet(MOODS[mood]), true);
    sky.renderOrder = DRAWN_FIRST;
    this.clouds.renderOrder = DRAWN_FIRST + 1;
    this.sky.add(sky, this.clouds);
    this.root.add(this.sky);
    for (const [name, ring] of Object.entries(FAR_RINGS) as [FarLayer, FarRing][]) {
      const mesh = this.layer(name, ringGeometry(ring, mapWidthM, mapDepthM), PAINT[name], false);
      mesh.position.set(mapWidthM / 2, 0, mapDepthM / 2);
      this.root.add(mesh);
    }
  }

  /** Paints one picture that is missing for this mood. True while there are more. */
  prepare(mood: SkyMood): boolean {
    if (this.mood !== mood) { this.mood = mood; this.missing = this.painted.length; }
    if (this.missing > 0) {
      this.paint(this.painted[this.painted.length - this.missing]!, mood);
      this.missing -= 1;
    }
    return this.missing > 0;
  }

  frame({ camera, mood, seconds, still }: { camera: THREE.Vector3; mood: SkyMood; seconds: number; still: boolean }): void {
    this.prepare(mood);
    this.sky.position.copy(camera);
    this.clouds.rotation.y = still ? 0 : seconds * CLOUD_TURN_RAD_PER_S;
  }

  dispose(): void {
    for (const { mesh } of this.painted) { mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose(); }
    this.root.removeFromParent();
  }

  private paint({ mesh, paint, sky }: Backdrop["painted"][number], mood: SkyMood): void {
    const first = !mesh.material.map;
    mesh.material.map?.dispose();
    mesh.material.map = pictureTexture(paint(mood), { smoothFar: !sky, repeat: false });
    mesh.visible = true;
    if (first) mesh.material.needsUpdate = true;
  }

  private layer(name: string, geometry: THREE.BufferGeometry, paint: (mood: SkyMood) => Picture, sky: boolean, side: THREE.Side = THREE.DoubleSide): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    // The colours already hold the air between; fog and lights of the map must not touch them again.
    const material = new THREE.MeshBasicMaterial({ side, alphaTest: 0.5, fog: false, ...(sky ? { depthTest: false, depthWrite: false } : {}) });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.name = `Far land: ${name}`;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    this.painted.push({ mesh, paint, sky });
    return mesh;
  }
}

/** Every cloud is a flat picture that faces the eyes, so its pixels stay square. */
export function cloudGeometry(): THREE.BufferGeometry {
  const { columns, rows, widthPx, heightPx } = CLOUD_SHEET, places = cloudPlaces(), position: number[] = [], uv: number[] = [], index: number[] = [];
  const facing = new THREE.Matrix4(), corner = new THREE.Vector3(), middle = new THREE.Vector3(), eyes = new THREE.Vector3();
  places.forEach(({ shape, turnRad, elevationRad, widthRad }, i) => {
    middle.set(Math.sin(turnRad) * Math.cos(elevationRad), Math.sin(elevationRad), Math.cos(turnRad) * Math.cos(elevationRad)).multiplyScalar(CLOUD_RADIUS_M);
    facing.lookAt(eyes, middle, THREE.Object3D.DEFAULT_UP).setPosition(middle);
    const half = Math.tan(widthRad / 2) * CLOUD_RADIUS_M, high = (half * heightPx) / widthPx, left = (shape % columns) / columns, top = 1 - Math.floor(shape / columns) / rows;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      corner.set(x * half, y * high, 0).applyMatrix4(facing);
      position.push(corner.x, corner.y, corner.z);
      // Seen from the back of the plane, left and right change places.
      uv.push(left + (x < 0 ? 1 / columns : 0), top - (y < 0 ? 1 / rows : 0));
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** An upright band around the map; its picture repeats a whole number of times. */
export function ringGeometry(ring: FarRing, mapWidthM: number, mapDepthM: number): THREE.BufferGeometry {
  const path = ringPath(mapWidthM, mapDepthM, ring.distanceM), around = path.at(-1)!.alongM, repeats = Math.max(1, Math.round(around / (ring.widthPx / ring.pxPerM)));
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  path.forEach(({ x, z, alongM }, i) => {
    const u = (alongM / around) * repeats, first = i * 2;
    position.push(x, ring.bottomM, z, x, ring.bottomM + ring.heightM, z);
    uv.push(u, 0, u, 1);
    if (i) index.push(first - 2, first, first - 1, first, first + 1, first - 1);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}
