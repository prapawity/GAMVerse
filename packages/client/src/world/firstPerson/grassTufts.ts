import * as THREE from "three";
import { ART_VOXELS_PER_M, artNoise, groundHeight, type RoomLayout } from "@gammyverse/shared";
import { pictureTexture } from "./pictureTexture";
import { isGrass } from "./surroundings";
import { paintTufts, TUFT_SHEET } from "./tuftPicture";

// Grass that stands up around the eyes. Painted strokes on flat ground look like a carpet from 1.3 m; a few large tufts
// and flowers give it depth and something to walk past.

const CELL_M = 1.05, GROWS_SHARE = 0.6, FLOWER_SHARE = 0.14;
/** Tufts are full-grown this near and end there, so that none jumps into sight. */
export const TUFTS = { fullM: 6.5, endM: 11, most: 220, fromThingsM: 0.35, moveAgainM: 0.2 } as const;
export type Tuft = { x: number; z: number; y: number; turnRad: number; size: number; /** Its picture on the sheet. */ column: number; row: number };

/** The tufts of a map, asked for by place: the same place always has the same tuft. */
export class TuftField {
  private readonly known = new Map<string, Tuft | null>();
  private readonly heightAt: ReturnType<typeof groundHeight>;
  constructor(private readonly layout: RoomLayout) { this.heightAt = groundHeight(layout); }

  /** Tufts within reach of a place in map coordinates. */
  near(x: number, z: number): Tuft[] {
    const tufts: Tuft[] = [], reach = Math.ceil(TUFTS.endM / CELL_M), column = Math.floor(x / CELL_M), row = Math.floor(z / CELL_M);
    for (let r = row - reach; r <= row + reach; r += 1) for (let c = column - reach; c <= column + reach; c += 1) {
      const tuft = this.at(c, r);
      if (tuft && Math.hypot(tuft.x - x, tuft.z - z) < TUFTS.endM) tufts.push(tuft);
    }
    return tufts.slice(0, TUFTS.most);
  }

  private at(column: number, row: number): Tuft | null {
    const key = `${column}:${row}`, known = this.known.get(key);
    if (known !== undefined) return known;
    const chance = (what: number) => artNoise(column, row, what, 91), x = (column + 0.1 + chance(1) * 0.8) * CELL_M, z = (row + 0.1 + chance(2) * 0.8) * CELL_M;
    const tuft = chance(3) < GROWS_SHARE && this.isFree(x, z) ? { x, z, y: this.heightAt(x, z), turnRad: chance(4) * Math.PI, size: 0.7 + chance(5) * 0.5, column: Math.floor(chance(6) * TUFT_SHEET.columns), row: chance(7) < FLOWER_SHARE ? 1 : 0 } : null;
    this.known.set(key, tuft);
    return tuft;
  }

  private isFree(x: number, z: number): boolean {
    const { layout } = this, apart = TUFTS.fromThingsM;
    // Also a little beside it, so that no blade hangs over a path or the edge of a hill.
    for (const [dx, dz] of [[0, 0], [apart, 0], [-apart, 0], [0, apart], [0, -apart]] as const) if (!isGrass(layout, x + dx, z + dz) || Math.abs(this.heightAt(x + dx, z + dz) - this.heightAt(x, z)) > 0.05) return false;
    const near = (thing: { x: number; z: number }, width: number, depth: number) => Math.abs(thing.x - x) < width / 2 + apart && Math.abs(thing.z - z) < depth / 2 + apart;
    return !layout.walls.some((wall) => near(wall, wall.axis === "horizontal" ? wall.length : wall.thickness, wall.axis === "horizontal" ? wall.thickness : wall.length))
      && !layout.props.some((prop) => near(prop, prop.width ?? 1, prop.depth ?? 1));
  }
}

/** Tufts grow small towards the end of their circle. */
export function tuftScale(distanceM: number): number { return Math.min(1, Math.max(0, (TUFTS.endM - distanceM) / (TUFTS.endM - TUFTS.fullM))); }

const PLANES = 2, CORNERS = 4;

/** All tufts around the eyes as one shape: two crossed pictures each. */
export class GrassTufts {
  readonly root = new THREE.Group();
  private readonly field: TuftField;
  private readonly position = new THREE.BufferAttribute(new Float32Array(TUFTS.most * PLANES * CORNERS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly uv = new THREE.BufferAttribute(new Float32Array(TUFTS.most * PLANES * CORNERS * 2), 2).setUsage(THREE.DynamicDrawUsage);
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private last: { x: number; z: number } | null = null;

  constructor(layout: RoomLayout, private readonly offset: { x: number; z: number }) {
    this.field = new TuftField(layout);
    const count = TUFTS.most * PLANES * CORNERS, geometry = new THREE.BufferGeometry(), index = new Uint16Array((count / CORNERS) * 6), up = new Float32Array(count * 3);
    for (let i = 0; i < count / CORNERS; i += 1) index.set([0, 1, 2, 0, 2, 3].map((corner) => i * CORNERS + corner), i * 6);
    // Lit like the ground they grow from, on both sides.
    for (let i = 0; i < count; i += 1) up[i * 3 + 1] = 1;
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("uv", this.uv);
    geometry.setAttribute("normal", new THREE.BufferAttribute(up, 3));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    const material = new THREE.MeshLambertMaterial({ map: pictureTexture(paintTufts(), { smoothFar: false, repeat: false }), alphaTest: 0.5, side: THREE.DoubleSide });
    // Three turns the light round for the back of a face; grass is as light from there.
    material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;").replace("#include <normal_fragment_begin>", "vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;"); };
    material.customProgramCacheKey = () => "grass-tufts";
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    this.root.name = "Tufts of grass";
    this.root.position.set(offset.x, 0, offset.z);
    this.root.add(this.mesh);
  }

  /** `eyes` in the world. */
  frame(eyes: { x: number; z: number }): void {
    if (this.last && Math.hypot(eyes.x - this.last.x, eyes.z - this.last.z) < TUFTS.moveAgainM) return;
    this.last = { x: eyes.x, z: eyes.z };
    const x = eyes.x - this.offset.x, z = eyes.z - this.offset.z, { columns, rows, widthPx, heightPx } = TUFT_SHEET;
    let n = 0;
    for (const tuft of this.field.near(x, z)) {
      const scale = tuft.size * tuftScale(Math.hypot(tuft.x - x, tuft.z - z)), half = (widthPx / ART_VOXELS_PER_M / 2) * scale, high = (heightPx / ART_VOXELS_PER_M) * scale, left = tuft.column / columns, right = left + 1 / columns, top = 1 - tuft.row / rows, bottom = top - 1 / rows;
      if (scale < 0.05) continue;
      for (let plane = 0; plane < PLANES; plane += 1) {
        const turn = tuft.turnRad + (plane * Math.PI) / PLANES, dx = Math.cos(turn) * half, dz = Math.sin(turn) * half;
        for (const [side, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { this.position.setXYZ(n, tuft.x + dx * side, tuft.y + up * high, tuft.z + dz * side); this.uv.setXY(n, side < 0 ? left : right, up ? top : bottom); n += 1; }
      }
    }
    this.mesh.geometry.setDrawRange(0, (n / CORNERS) * 6);
    this.position.needsUpdate = this.uv.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
    this.root.removeFromParent();
  }
}
