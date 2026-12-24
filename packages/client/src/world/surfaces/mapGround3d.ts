import * as THREE from "three";
import { ART_VOXELS_PER_M, GROUND_TILE_M, GROUND_TILE_PX, groundOverviewSize, paintGroundOverview, paintGroundTile, planGround, type GroundPlan, type RoomLayout } from "@gammyverse/shared";
import { PaintedLayers } from "./paintedLayers";

/** Ground around the map, in tiles of 8 m. */
const MARGIN_TILES = 6;
/** Sharp pictures on the graphics card: 256 KB each. 128 cover 90 × 90 m around the viewer. */
const MAX_SHARP_TILES = 128;
const SHARP_RADIUS_M = 46;
const FRAME_BUDGET_MS = 4;
const OVERVIEW_PX_PER_M = 8, LARGE_MAP_OVERVIEW_PX_PER_M = 3, LARGE_MAP_M2 = 9000;

type Tile = { column: number; row: number; layer: number };

/**
 * The painted ground in 3D: one flat square. Near the viewer it shows the same sharp pictures as the 2D map, painted
 * a few per frame; farther away, and until they are ready, a small picture of the whole map.
 */
export class MapGround3d {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private readonly plan: GroundPlan;
  private readonly columns: number;
  private readonly rows: number;
  private readonly sharp: PaintedLayers;
  private readonly capacity: number;
  /** Which layer holds the sharp picture of a tile, plus one; 0 when there is none. */
  private readonly layerOfTile: THREE.DataTexture;
  private readonly overview: THREE.DataTexture;
  private readonly tiles = new Map<number, Tile>();
  private readonly freeLayers: number[];

  constructor(layout: RoomLayout) {
    this.plan = planGround(layout);
    const { widthPx, depthPx } = this.plan, widthM = widthPx / ART_VOXELS_PER_M, depthM = depthPx / ART_VOXELS_PER_M;
    this.columns = Math.ceil(widthPx / GROUND_TILE_PX) + MARGIN_TILES * 2;
    this.rows = Math.ceil(depthPx / GROUND_TILE_PX) + MARGIN_TILES * 2;
    this.capacity = Math.min(MAX_SHARP_TILES, this.columns * this.rows);
    this.sharp = new PaintedLayers(GROUND_TILE_PX, GROUND_TILE_PX, this.capacity, false);
    this.freeLayers = Array.from({ length: this.capacity }, (_, i) => this.capacity - 1 - i);
    this.layerOfTile = new THREE.DataTexture(new Uint8Array(this.columns * this.rows), this.columns, this.rows, THREE.RedIntegerFormat, THREE.UnsignedByteType);
    this.layerOfTile.internalFormat = "R8UI";
    this.layerOfTile.unpackAlignment = 1;
    this.layerOfTile.needsUpdate = true;
    this.overview = overviewTexture(this.plan, widthM * depthM > LARGE_MAP_M2 ? LARGE_MAP_OVERVIEW_PX_PER_M : OVERVIEW_PX_PER_M);
    const sizeX = this.columns * GROUND_TILE_M, sizeZ = this.rows * GROUND_TILE_M;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ), this.material(widthPx, depthPx));
    this.mesh.name = "Painted ground";
    this.mesh.rotation.x = -Math.PI / 2;
    // The world counts metres from the north-west corner of the map.
    this.mesh.position.set(sizeX / 2 - MARGIN_TILES * GROUND_TILE_M, 0, sizeZ / 2 - MARGIN_TILES * GROUND_TILE_M);
    this.mesh.receiveShadow = true;
    this.mesh.userData.blasterSurface = "floor";
  }

  private material(widthPx: number, depthPx: number): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uSharp: { value: this.sharp.texture }, uLayerOfTile: { value: this.layerOfTile }, uOverview: { value: this.overview },
        uMapPx: { value: new THREE.Vector2(widthPx, depthPx) }, uOutside: { value: new THREE.Color(this.plan.ground(0, 0)) },
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vGroundPx;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvec4 groundPlace = modelMatrix * vec4(position, 1.0); vGroundPx = groundPlace.xz * ${ART_VOXELS_PER_M.toFixed(1)};`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
uniform highp sampler2DArray uSharp;
uniform highp usampler2D uLayerOfTile;
uniform sampler2D uOverview;
uniform vec2 uMapPx;
uniform vec3 uOutside;
varying vec2 vGroundPx;`)
        .replace("#include <map_fragment>", `
vec2 mapShare = vGroundPx / uMapPx;
bool onMap = all(greaterThanEqual(mapShare, vec2(0.0))) && all(lessThanEqual(mapShare, vec2(1.0)));
vec3 groundColour = onMap ? texture2D(uOverview, mapShare).rgb : uOutside;
float groundPxPerScreenPx = max(length(dFdx(vGroundPx)), length(dFdy(vGroundPx)));
ivec2 groundPx = ivec2(floor(vGroundPx));
ivec2 groundTile = ivec2(floor(vGroundPx / ${GROUND_TILE_PX}.0));
uint groundLayer = texelFetch(uLayerOfTile, groundTile + ${MARGIN_TILES}, 0).r;
if (groundLayer > 0u) {
  vec3 sharpColour = texelFetch(uSharp, ivec3(groundPx - groundTile * ${GROUND_TILE_PX}, int(groundLayer) - 1), 0).rgb;
  groundColour = mix(sharpColour, groundColour, smoothstep(1.4, 4.5, groundPxPerScreenPx));
}
diffuseColor.rgb *= groundColour;`);
    };
    material.customProgramCacheKey = () => "painted-ground";
    return material;
  }

  /** Paints missing pictures around the viewer, for a few milliseconds. True while some are missing. */
  update(x: number, z: number): boolean {
    const startedAt = performance.now(), missing = this.missingNear(x, z);
    for (const tile of missing) {
      if (performance.now() - startedAt >= FRAME_BUDGET_MS) return true;
      this.paint(tile.column, tile.row, x, z);
    }
    return false;
  }

  private away(tile: { column: number; row: number }, x: number, z: number): number {
    return Math.hypot((tile.column + 0.5) * GROUND_TILE_M - x, (tile.row + 0.5) * GROUND_TILE_M - z);
  }
  private key(column: number, row: number): number { return (row + MARGIN_TILES) * this.columns + column + MARGIN_TILES; }

  private missingNear(x: number, z: number): { column: number; row: number }[] {
    const reach = Math.ceil(SHARP_RADIUS_M / GROUND_TILE_M), middleColumn = Math.floor(x / GROUND_TILE_M), middleRow = Math.floor(z / GROUND_TILE_M), found: { column: number; row: number; away: number }[] = [];
    for (let row = Math.max(-MARGIN_TILES, middleRow - reach); row <= Math.min(this.rows - MARGIN_TILES - 1, middleRow + reach); row += 1)
      for (let column = Math.max(-MARGIN_TILES, middleColumn - reach); column <= Math.min(this.columns - MARGIN_TILES - 1, middleColumn + reach); column += 1) {
        if (this.tiles.has(this.key(column, row))) continue;
        const away = this.away({ column, row }, x, z);
        if (away <= SHARP_RADIUS_M) found.push({ column, row, away });
      }
    return found.sort((a, b) => a.away - b.away);
  }

  private paint(column: number, row: number, x: number, z: number): void {
    const layer = this.freeLayers.pop() ?? this.dropFarthest(x, z), key = this.key(column, row);
    this.sharp.write(layer, paintGroundTile(this.plan, column, row));
    this.tiles.set(key, { column, row, layer });
    this.setLayer(key, layer + 1);
  }
  private dropFarthest(x: number, z: number): number {
    let farthest: Tile | undefined, distance = -1;
    for (const tile of this.tiles.values()) { const away = this.away(tile, x, z); if (away > distance) { distance = away; farthest = tile; } }
    const key = this.key(farthest!.column, farthest!.row);
    this.tiles.delete(key);
    this.setLayer(key, 0);
    return farthest!.layer;
  }
  private setLayer(key: number, value: number): void {
    (this.layerOfTile.image.data as Uint8Array)[key] = value;
    this.layerOfTile.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.sharp.dispose();
    this.layerOfTile.dispose();
    this.overview.dispose();
  }
}

function overviewTexture(plan: GroundPlan, pxPerM: number): THREE.DataTexture {
  const { width, height } = groundOverviewSize(plan, pxPerM), { pixels } = paintGroundOverview(plan, pxPerM), data = new Uint8Array(width * height * 4);
  pixels.forEach((colour, i) => { data[i * 4] = colour >> 16; data[i * 4 + 1] = colour >> 8; data[i * 4 + 2] = colour; data[i * 4 + 3] = 255; });
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
