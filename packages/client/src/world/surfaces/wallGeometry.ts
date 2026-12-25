import * as THREE from "three";
import { ART_VOXELS_PER_M, toneRgb, type DoorLeaf, type Rgb, type WallPiece } from "@gammyverse/shared";

/** Where a face takes its colour from: a layer of the wall pictures or one flat colour. */
type FaceLook = { layer: number; fromM?: number } | { colour: Rgb };
export type WallLayers = { front: FaceLook; back: FaceLook; ends: FaceLook; cap: Rgb };

type Corner = readonly [x: number, y: number, z: number];
class FaceList {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly texel: number[] = [];
  private readonly flat: number[] = [];
  private readonly index: number[] = [];

  /** A rectangle from its lower left corner, seen from outside; `width` and `height` are its size in metres. */
  add(origin: Corner, along: Corner, up: Corner, width: number, height: number, look: FaceLook): void {
    const first = this.position.length / 3, normal = new THREE.Vector3(...along).cross(new THREE.Vector3(...up));
    const colour = new THREE.Color("colour" in look ? look.colour : 0xffffff), fromM = ("fromM" in look && look.fromM) || 0;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      for (let i = 0; i < 3; i += 1) this.position.push(origin[i]! + along[i]! * u * width + up[i]! * v * height);
      this.normal.push(normal.x, normal.y, normal.z);
      this.texel.push((u * width + fromM) * ART_VOXELS_PER_M, v * height * ART_VOXELS_PER_M, "layer" in look ? look.layer : -1);
      this.flat.push(colour.r, colour.g, colour.b);
    }
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute("wallTexel", new THREE.Float32BufferAttribute(this.texel, 3));
    geometry.setAttribute("wallColour", new THREE.Float32BufferAttribute(this.flat, 3));
    geometry.setIndex(this.index);
    return geometry;
  }
}

const UP: Corner = [0, 1, 0];
/** A box standing on the ground: `length` along x, front toward +z. It has no underside. */
function standingBox(length: number, height: number, thickness: number, startX: number, looks: WallLayers): THREE.BufferGeometry {
  const faces = new FaceList(), endX = startX + length, half = thickness / 2;
  faces.add([startX, 0, half], [1, 0, 0], UP, length, height, looks.front);
  faces.add([endX, 0, -half], [-1, 0, 0], UP, length, height, looks.back);
  faces.add([startX, 0, -half], [0, 0, 1], UP, thickness, height, looks.ends);
  faces.add([endX, 0, half], [0, 0, -1], UP, thickness, height, looks.ends);
  faces.add([startX, height, half], [1, 0, 0], [0, 0, -1], length, thickness, { colour: looks.cap });
  return faces.geometry();
}

/** The wall in its own space; `wallMatrix` puts it on the map. */
export function wallGeometry(piece: WallPiece, layers: { front: number; back: number }): THREE.BufferGeometry {
  const side: FaceLook = { colour: toneRgb(piece.cap, piece.post ? 1 : 1.12) };
  return standingBox(piece.length, piece.height, piece.thickness, -piece.length / 2, {
    front: piece.post ? side : { layer: layers.front, fromM: piece.patternFrom?.front }, back: piece.post ? side : { layer: layers.back, fromM: piece.patternFrom?.back }, ends: side, cap: piece.cap,
  });
}
/** Turns the front of a wall that runs from north to south toward the east. */
export function wallMatrix(piece: WallPiece, offsetX: number, offsetZ: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationY(piece.axis === "vertical" ? Math.PI / 2 : 0).setPosition(piece.x + offsetX, piece.groundM, piece.z + offsetZ);
}

const LEAF_THICKNESS_M = 2.5 / ART_VOXELS_PER_M;
/** A door leaf in its own space, with its hinge at the origin and its handle at the far end of +x. */
export function leafGeometry(leaf: DoorLeaf, layers: { front: number; back: number }, edge: Rgb): THREE.BufferGeometry {
  return standingBox(leaf.width, leaf.height, LEAF_THICKNESS_M, 0, { front: { layer: layers.front }, back: { layer: layers.back }, ends: { colour: edge }, cap: edge });
}
/** Place of a leaf that is opened by `progress`: 0 closed, 1 open. */
export function leafMatrix(leaf: DoorLeaf, progress: number, offsetX: number, offsetZ: number, groundM = 0): THREE.Matrix4 {
  const closed = leaf.axis === "vertical" ? -leaf.direction * (Math.PI / 2) : leaf.direction > 0 ? 0 : Math.PI;
  return new THREE.Matrix4().makeRotationY(closed + leaf.openTurn * progress).setPosition(leaf.hingeX + offsetX, groundM, leaf.hingeZ + offsetZ);
}
