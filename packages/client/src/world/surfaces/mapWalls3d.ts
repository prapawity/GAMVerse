import * as THREE from "three";
import {
  ART_VOXELS_PER_M, doorLeaves, doorPaint, groundHeight, SEE_THROUGH, standingLevel, WALL_REACH_M, WALL_LOOKS, WALL_REPEAT_PX, wallPieces, withShipWindows,
  type DoorLeaf, type GroundHeight, type RoomLayout, type WallFace, type WallPaint, type WallPiece,
} from "@gammyverse/shared";
import type { FadingThing } from "../camera/cameraOcclusion";
import { PaintedLayers } from "./paintedLayers";
import { leafGeometry, leafMatrix, wallGeometry, wallMatrix } from "./wallGeometry";
import { createWallMaterial } from "./wallMaterial";

/** Pictures are this tall; a wall of 6 m, the tallest a map can hold, needs all of it. */
const LAYER_HEIGHT_PX = 192;
const FIRST_LAYERS = 16;
const VERTICES_PER_BOX = 20, INDICES_PER_BOX = 30;
const DOOR_EDGE = { wood: 0x8a5528, ship: 0x3d465c } as const;

/** One picture of a wall look. Above the wall its top row goes on, so that smaller versions of the picture stay clean. */
function paintLayer(paint: WallPaint, columns: number, rows: number, mirrored = false): Int32Array {
  const pixels = new Int32Array(WALL_REPEAT_PX * LAYER_HEIGHT_PX).fill(SEE_THROUGH);
  for (let v = 0; v < LAYER_HEIGHT_PX; v += 1) for (let u = 0; u < columns; u += 1) pixels[v * WALL_REPEAT_PX + u] = paint(mirrored ? columns - 1 - u : u, Math.min(v, rows - 1), rows);
  return pixels;
}

/** A box in a batch: its number there, its size in its own space, and the part of it that the camera reads. */
type Placed = { id: number; box: THREE.Box3; thing: FadingThing };

/** All walls and doors of a map in two draw calls: solid ones, and glass ones that throw no shadow. */
export class MapWalls3d {
  readonly root = new THREE.Group();
  readonly fading: FadingThing[] = [];
  private readonly layers = new PaintedLayers(WALL_REPEAT_PX, LAYER_HEIGHT_PX, FIRST_LAYERS, true);
  private readonly material = createWallMaterial(this.layers);
  private readonly leaves = new Map<string, (Placed & { leaf: DoorLeaf; mesh: THREE.BatchedMesh })[]>();

  private readonly heightAt: GroundHeight;

  constructor(layout: RoomLayout, private readonly offset: { x: number; z: number }) {
    this.heightAt = groundHeight(layout);
    const pieces = wallPieces(layout), leaves = doorLeaves(layout), isGlass = (piece: WallPiece) => !piece.post && Boolean(WALL_LOOKS[piece.front.finish].glass);
    this.root.name = "Walls and doors";
    const solid = this.batch(pieces.filter((piece) => !isGlass(piece)), leaves), glass = this.batch(pieces.filter(isGlass), []);
    if (glass) glass.castShadow = false;
    for (const mesh of [solid, glass]) if (mesh) this.root.add(mesh);
  }

  private batch(pieces: readonly WallPiece[], leaves: readonly DoorLeaf[]): THREE.BatchedMesh | null {
    const count = pieces.length + leaves.length;
    if (!count) return null;
    const mesh = new THREE.BatchedMesh(count, count * VERTICES_PER_BOX, count * INDICES_PER_BOX, this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    for (const piece of pieces) this.place(mesh, wallGeometry(piece, { front: this.faceLayer(piece.front, piece.height), back: this.faceLayer(piece.back, piece.height) }), wallMatrix(piece, this.offset.x, this.offset.z, standingLevel(this.heightAt, piece, WALL_REACH_M)));
    for (const leaf of leaves) {
      const placed = this.place(mesh, leafGeometry(leaf, { front: this.doorLayer(leaf, false), back: this.doorLayer(leaf, true) }, DOOR_EDGE[leaf.style]), this.leafPlace(leaf, 0));
      const entry = { ...placed, leaf, mesh }, known = this.leaves.get(leaf.doorId);
      if (known) known.push(entry); else this.leaves.set(leaf.doorId, [entry]);
    }
    return mesh;
  }

  private leafPlace(leaf: DoorLeaf, progress: number): THREE.Matrix4 {
    return leafMatrix(leaf, progress, this.offset.x, this.offset.z, standingLevel(this.heightAt, { x: leaf.hingeX, z: leaf.hingeZ }, WALL_REACH_M));
  }

  private place(mesh: THREE.BatchedMesh, geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): Placed {
    const id = mesh.addInstance(mesh.addGeometry(geometry)), colour = new THREE.Vector4(1, 1, 1, 1);
    mesh.setMatrixAt(id, matrix);
    mesh.setColorAt(id, colour);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!, thing = { bounds: box.clone().applyMatrix4(matrix), setOpacity: (opacity: number) => { colour.w = opacity; mesh.setColorAt(id, colour); } };
    this.fading.push(thing);
    geometry.dispose();
    return { id, box, thing };
  }

  private faceLayer(face: WallFace, heightM: number): number {
    const rows = Math.max(1, Math.min(LAYER_HEIGHT_PX, Math.round(heightM * ART_VOXELS_PER_M)));
    return this.layers.layer(`${face.finish}|${face.colour}|${rows}|${face.windows ? "windows" : ""}`, () => {
      const paint = WALL_LOOKS[face.finish].paint(face.colour);
      return paintLayer(face.windows ? withShipWindows(paint) : paint, WALL_REPEAT_PX, rows);
    });
  }

  private doorLayer(leaf: DoorLeaf, mirrored: boolean): number {
    const columns = Math.min(WALL_REPEAT_PX, Math.max(1, Math.round(leaf.width * ART_VOXELS_PER_M))), rows = Math.min(LAYER_HEIGHT_PX, Math.round(leaf.height * ART_VOXELS_PER_M));
    return this.layers.layer(`door|${leaf.style}|${columns}|${rows}|${mirrored}`, () => paintLayer(doorPaint(leaf.style, columns), columns, rows, mirrored));
  }

  /** Turns the leaves of a door: 0 closed, 1 open. */
  openDoor(doorId: string, progress: number): void {
    for (const { leaf, mesh, id, box, thing } of this.leaves.get(doorId) ?? []) {
      const place = this.leafPlace(leaf, progress);
      mesh.setMatrixAt(id, place);
      thing.bounds.copy(box).applyMatrix4(place);
    }
  }

  dispose(): void {
    for (const mesh of this.root.children) (mesh as THREE.BatchedMesh).dispose();
    this.material.dispose();
    this.layers.dispose();
  }
}
