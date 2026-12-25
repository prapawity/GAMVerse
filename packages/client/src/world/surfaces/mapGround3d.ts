import * as THREE from "three";
import { ART_VOXELS_PER_M, GROUND_TILE_M, GROUND_TILE_PX, groundOverviewSize, groundRelief, paintGroundSide, type GroundPlan, type GroundSideFace, type RoomLayout } from "@gammyverse/shared";
import { groundSideGeometry, groundTopGeometry } from "./groundGeometry";
import { GroundPictures } from "./groundPictures";
import { meadowSlopeGeometry } from "./meadowSlopes";
import { PaintedLayers } from "./paintedLayers";
import { createWallMaterial } from "./wallMaterial";

/** Ground around the map, in tiles of 8 m. */
const MARGIN_TILES = 6;
/** Sharp pictures on the graphics card: 256 KB each. 128 cover 90 × 90 m around the viewer. */
const MAX_SHARP_TILES = 128;
const SHARP_RADIUS_M = 46;
/** Pictures of the sides of hills and ponds; the tallest side is 73 px. */
const SIDE_WIDTH_PX = 256, SIDE_HEIGHT_PX = 96, FIRST_SIDE_LAYERS = 8;
/** So many sharp pictures at the viewer's feet come before the overview, and all others after it. */
const SHARP_BEFORE_OVERVIEW = 4;
/** The overview is painted in strips: where there is no painting thread, a whole one would stop the page for a second. */
const OVERVIEW_STRIP_ROWS = 16;
const OVERVIEW_PX_PER_M = 8, LARGE_MAP_OVERVIEW_PX_PER_M = 3, LARGE_MAP_M2 = 9000;

type Tile = { column: number; row: number; layer: number };

/**
 * The painted ground in 3D: flat pieces at the heights of the map and the upright sides between them. Near the viewer
 * it shows the same sharp pictures as the 2D map; farther away, and until they are ready, a small one of the whole map.
 */
export class MapGround3d {
  readonly root = new THREE.Group();
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly sides: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private slopes: THREE.Mesh | null = null;
  private shaped = false;
  private readonly sidePictures = new PaintedLayers(SIDE_WIDTH_PX, SIDE_HEIGHT_PX, FIRST_SIDE_LAYERS, true);
  private readonly pictures = new GroundPictures("above");
  private readonly ordered = new Set<number>();
  private readonly plan: GroundPlan;
  private readonly columns: number;
  private readonly rows: number;
  private readonly sharp: PaintedLayers;
  private readonly capacity: number;
  /** Which layer holds the sharp picture of a tile, plus one; 0 when there is none. */
  private readonly layerOfTile: THREE.DataTexture;
  private readonly overview: THREE.DataTexture;
  private readonly overviewPxPerM: number;
  /** Rows of the overview that are ordered, and those that are painted. */
  private overviewOrdered = 0;
  private overviewPainted = 0;
  private readonly tiles = new Map<number, Tile>();
  private readonly freeLayers: number[];

  constructor(layout: RoomLayout) {
    this.plan = this.pictures.show(layout);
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
    this.overviewPxPerM = widthM * depthM > LARGE_MAP_M2 ? LARGE_MAP_OVERVIEW_PX_PER_M : OVERVIEW_PX_PER_M;
    this.overview = overviewTexture(this.plan, this.overviewPxPerM);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material(widthPx, depthPx));
    this.sides = new THREE.Mesh(new THREE.BufferGeometry(), createWallMaterial(this.sidePictures));
    this.root.name = "Painted ground";
    for (const part of [this.mesh, this.sides]) { part.receiveShadow = true; part.userData.blasterSurface = "floor"; }
  }

  /** Cuts the ground into its pieces. Whoever stays in the 2D view never waits for it. */
  private shape(): void {
    this.shaped = true;
    const relief = groundRelief(this.plan), { widthPx, depthPx } = this.plan;
    // The world counts metres from the north-west corner of the map.
    this.mesh.geometry = groundTopGeometry(relief, widthPx, depthPx, MARGIN_TILES * GROUND_TILE_PX);
    this.root.add(this.mesh);
    if (relief.sides.length) { this.sides.geometry = groundSideGeometry(relief.sides, (side) => this.sideLayer(side)); this.root.add(this.sides); }
    const slopes = meadowSlopeGeometry(relief, widthPx, depthPx);
    if (slopes) { this.slopes = new THREE.Mesh(slopes, this.mesh.material); this.slopes.receiveShadow = true; this.slopes.userData.blasterSurface = "floor"; this.root.add(this.slopes); }
  }

  private sideLayer({ floor: index, low, high }: GroundSideFace): number {
    const floor = this.plan.floors[index], height = Math.min(SIDE_HEIGHT_PX, high - low);
    return this.sidePictures.layer(`${floor ? `${floor.side}|${floor.colour}|${floor.edge}|${floor.steps ? "steps" : ""}` : "ground"}|${height}`, () => {
      const side = paintGroundSide(this.plan, index, SIDE_WIDTH_PX, height), picture = new Int32Array(SIDE_WIDTH_PX * SIDE_HEIGHT_PX);
      // Below the side its last row goes on, so that smaller versions of the picture stay clean.
      for (let row = 0; row < SIDE_HEIGHT_PX; row += 1) picture.set(side.subarray(Math.min(row, height - 1) * SIDE_WIDTH_PX, (Math.min(row, height - 1) + 1) * SIDE_WIDTH_PX), row * SIDE_WIDTH_PX);
      return picture;
    });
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
vec3 mapColour = texture2D(uOverview, clamp(mapShare, 0.0, 1.0)).rgb;
// Beyond the map the meadow goes on in soft patches of three tones.
vec2 meadow = vGroundPx * 0.0042;
float patchTone = sin(meadow.x + 1.7 * sin(meadow.y * 0.63)) + sin(meadow.y * 1.31 + 1.4 * sin(meadow.x * 0.47)) + 0.5 * sin((meadow.x + meadow.y) * 2.9);
vec3 groundColour = onMap ? mapColour : uOutside * (patchTone > 0.9 ? vec3(1.12, 1.09, 1.0) : patchTone < -0.9 ? vec3(0.86, 0.91, 0.9) : vec3(1.0));
float groundPxPerScreenPx = max(length(dFdx(vGroundPx)), length(dFdy(vGroundPx)));
ivec2 groundPx = ivec2(floor(vGroundPx));
// The outermost pixels are painted as the edge of a cliff, but the meadow rises to them.
if (onMap) groundPx = clamp(groundPx, ivec2(1), ivec2(uMapPx) - 2);
ivec2 groundTile = ivec2(floor(vec2(groundPx) / ${GROUND_TILE_PX}.0));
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

  /** Orders missing pictures around the place the viewer looks at. True while some are missing. Call it only for frames that are drawn. */
  update(x: number, z: number): boolean {
    if (!this.shaped) this.shape();
    this.pictures.startFrame();
    for (const tile of this.missingNear(x, z)) {
      if (this.tiles.size + this.ordered.size >= SHARP_BEFORE_OVERVIEW) this.orderOverview();
      if (!this.pictures.mayOrder) return true;
      this.orderTile(tile, x, z);
    }
    this.orderOverview();
    return this.ordered.size > 0 || this.overviewPainted < this.overview.image.height;
  }

  private orderTile({ column, row }: { column: number; row: number }, x: number, z: number): void {
    const key = this.key(column, row);
    this.ordered.add(key);
    this.pictures.order({ kind: "tile", column, row }, (picture) => {
      this.ordered.delete(key);
      const layer = this.freeLayers.pop() ?? this.dropFarthest(x, z);
      this.sharp.writeLayer(layer, picture);
      this.tiles.set(key, { column, row, layer });
      this.setLayer(key, layer + 1);
    });
  }

  private orderOverview(): void {
    const { data, width, height } = this.overview.image as { data: Uint8Array; width: number; height: number };
    while (this.overviewOrdered < height && this.pictures.mayOrder) {
      const from = this.overviewOrdered, to = this.overviewOrdered = Math.min(height, from + OVERVIEW_STRIP_ROWS);
      this.pictures.order({ kind: "overview", pxPerM: this.overviewPxPerM, rows: [from, to] }, (picture) => {
        data.set(picture, from * width * 4);
        this.overviewPainted = to;
        if (to === height) this.overview.needsUpdate = true;
      });
    }
  }

  private away(tile: { column: number; row: number }, x: number, z: number): number {
    return Math.hypot((tile.column + 0.5) * GROUND_TILE_M - x, (tile.row + 0.5) * GROUND_TILE_M - z);
  }
  private key(column: number, row: number): number { return (row + MARGIN_TILES) * this.columns + column + MARGIN_TILES; }

  private missingNear(x: number, z: number): { column: number; row: number }[] {
    const reach = Math.ceil(SHARP_RADIUS_M / GROUND_TILE_M), middleColumn = Math.floor(x / GROUND_TILE_M), middleRow = Math.floor(z / GROUND_TILE_M), found: { column: number; row: number; away: number }[] = [];
    for (let row = Math.max(-MARGIN_TILES, middleRow - reach); row <= Math.min(this.rows - MARGIN_TILES - 1, middleRow + reach); row += 1)
      for (let column = Math.max(-MARGIN_TILES, middleColumn - reach); column <= Math.min(this.columns - MARGIN_TILES - 1, middleColumn + reach); column += 1) {
        const key = this.key(column, row);
        if (this.tiles.has(key) || this.ordered.has(key)) continue;
        const away = this.away({ column, row }, x, z);
        if (away <= SHARP_RADIUS_M) found.push({ column, row, away });
      }
    return found.sort((a, b) => a.away - b.away);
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
    this.pictures.dispose();
    for (const part of [this.mesh, this.sides]) { part.geometry.dispose(); part.material.dispose(); }
    this.slopes?.geometry.dispose();
    this.sidePictures.dispose();
    this.sharp.dispose();
    this.layerOfTile.dispose();
    this.overview.dispose();
  }
}

/** The small picture of the map, in the colour of its ground until it is painted. */
function overviewTexture(plan: GroundPlan, pxPerM: number): THREE.DataTexture {
  const { width, height } = groundOverviewSize(plan, pxPerM), data = new Uint8Array(width * height * 4), colour = plan.ground(0, 0);
  new Uint32Array(data.buffer).fill(0xff000000 | ((colour & 255) << 16) | (colour & 0xff00) | (colour >> 16));
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
