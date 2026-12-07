import * as THREE from "three";
import type { RoomWallFinish } from "@gammyverse/shared";

import { finishTexture, PAINTERS, paintPanel, WALL_TEXTURE_TILE_M } from "./wallFinishTextures";

// Box UVs are rewritten in metres so bricks and planks keep their real size on every wall length.
const BASEBOARD_HEIGHT_M = 0.12;
const BASEBOARD_PROUD_M = 0.025;
const CAP_HEIGHT_M = 0.06;
const CAP_PROUD_M = 0.035;
const WAINSCOT_HEIGHT_M = 0.95;
const WAINSCOT_PROUD_M = 0.015;
const WAINSCOT_RAIL_HEIGHT_M = 0.05;
/** Window band in an outward wall: sill and head height, and the narrowest wall segment that gets one. */
const WINDOW_SILL_M = 0.9;
const WINDOW_HEAD_M = 2.05;
const WINDOW_MIN_SEGMENT_M = 1.4;
const WINDOW_SIDE_M = 0.3;
const WINDOW_FRAME_M = 0.05;
/** How much the wall's stored colour tints natural materials (brick, timber, stone). */
const NATURAL_TINT_RATIO = 0.22;

const materialCache = new Map<string, THREE.MeshStandardMaterial>();
function cachedMaterial(key: string, make: () => THREE.MeshStandardMaterial) {
  let material = materialCache.get(key);
  if (!material) materialCache.set(key, (material = make()));
  return material;
}

function surfaceMaterial(finish: Exclude<RoomWallFinish, "wainscot">, color: string) {
  const natural = finish === "brick" || finish === "wood" || finish === "stone" || finish === "hull";
  const tint = natural ? new THREE.Color("#ffffff").lerp(new THREE.Color(color), NATURAL_TINT_RATIO) : new THREE.Color(color);
  if (finish === "tile") tint.lerp(new THREE.Color("#ffffff"), 0.55);
  return cachedMaterial(`${finish}|${tint.getHexString()}`, () => new THREE.MeshStandardMaterial({
    color: tint,
    map: finishTexture(finish, PAINTERS[finish]),
    roughness: finish === "tile" ? 0.35 : finish === "hull" ? 0.5 : finish === "plaster" ? 0.92 : 0.85,
    metalness: finish === "hull" ? 0.35 : 0,
  }));
}

const trimMaterial = (color: string) => cachedMaterial(`trim|${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
const glassMaterial = () => cachedGlass ??= new THREE.MeshPhysicalMaterial({ color: "#d6f1ff", transparent: true, opacity: 0.18, roughness: 0.02, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
let cachedGlass: THREE.MeshPhysicalMaterial | undefined;
const panelMaterial = () => cachedMaterial("panel", () => new THREE.MeshStandardMaterial({ color: "#ffffff", map: finishTexture("panel", paintPanel), roughness: 0.7 }));

/** Rewrite BoxGeometry UVs in metres so a tiled texture keeps real-world scale. */
function boxWithMetreUvs(width: number, height: number, depth: number) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z, four vertices each.
  const faceSize: Array<[number, number]> = [[depth, height], [depth, height], [width, depth], [width, depth], [width, height], [width, height]];
  for (let face = 0; face < 6; face += 1) {
    const [u, v] = faceSize[face]!;
    for (let corner = 0; corner < 4; corner += 1) {
      const index = face * 4 + corner;
      uv.setXY(index, uv.getX(index) * u / WALL_TEXTURE_TILE_M, uv.getY(index) * v / WALL_TEXTURE_TILE_M);
    }
  }
  uv.needsUpdate = true;
  return geometry;
}

export type WallFinishSegment = { axis: "horizontal" | "vertical"; length: number; thickness: number; height: number; color: string; finish: RoomWallFinish;
  /** Cut a glazed window band into the segment (private rooms' outward wall). */
  window?: boolean };

/**
 * One solid wall segment with its finish, skirting board and top cap, centred on
 * the origin at floor level. Materials are shared across walls (userData flag)
 * so scene teardown must not dispose them.
 */
export function createWallFinishSegment(segment: WallFinishSegment): THREE.Group {
  const { axis, length, thickness, height, color, finish } = segment;
  const group = new THREE.Group();
  const box = (alongLength: number, h: number, across: number, y: number, material: THREE.Material, along = 0) => {
    const run = across > thickness ? alongLength - 0.004 : alongLength;
    const mesh = new THREE.Mesh(boxWithMetreUvs(axis === "horizontal" ? run : across, h, axis === "horizontal" ? across : run), material);
    mesh.position.y = y;
    if (axis === "horizontal") mesh.position.x = along; else mesh.position.z = along;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.sharedRoomPropMaterials = true;
    group.add(mesh);
    return mesh;
  };
  if (finish === "wainscot") {
    box(length, height, thickness, height / 2, surfaceMaterial("plaster", color));
    box(length, WAINSCOT_HEIGHT_M, thickness + WAINSCOT_PROUD_M * 2, WAINSCOT_HEIGHT_M / 2, panelMaterial());
    box(length, WAINSCOT_RAIL_HEIGHT_M, thickness + WAINSCOT_PROUD_M * 4, WAINSCOT_HEIGHT_M, trimMaterial("#e9e4da"));
  } else if (segment.window && length >= WINDOW_MIN_SEGMENT_M && height > WINDOW_HEAD_M) {
    const surface = surfaceMaterial(finish, color);
    const glassLength = length - 2 * WINDOW_SIDE_M;
    box(length, WINDOW_SILL_M, thickness, WINDOW_SILL_M / 2, surface);
    box(length, height - WINDOW_HEAD_M, thickness, (height + WINDOW_HEAD_M) / 2, surface);
    for (const side of [-1, 1]) box(WINDOW_SIDE_M, WINDOW_HEAD_M - WINDOW_SILL_M, thickness, (WINDOW_SILL_M + WINDOW_HEAD_M) / 2, surface, side * (length - WINDOW_SIDE_M) / 2);
    const frame = trimMaterial("#8fdcff");
    for (const y of [WINDOW_SILL_M, WINDOW_HEAD_M]) box(glassLength, WINDOW_FRAME_M, thickness + 0.02, y, frame);
    const glass = box(glassLength, WINDOW_HEAD_M - WINDOW_SILL_M, 0.03, (WINDOW_SILL_M + WINDOW_HEAD_M) / 2, glassMaterial());
    glass.castShadow = false;
    glass.renderOrder = 2;
  } else {
    box(length, height, thickness, height / 2, surfaceMaterial(finish, color));
  }
  const masonry = finish === "brick" || finish === "stone" || finish === "hull";
  if (!masonry) box(length, BASEBOARD_HEIGHT_M, thickness + BASEBOARD_PROUD_M * 2, BASEBOARD_HEIGHT_M / 2, trimMaterial(finish === "wood" ? "#4a2f1c" : "#ece8df"));
  box(length, CAP_HEIGHT_M, thickness + CAP_PROUD_M * 2, height - CAP_HEIGHT_M / 2, trimMaterial(masonry ? "#9c968c" : finish === "wood" ? "#5a3a22" : "#f7f5f0"));
  return group;
}
