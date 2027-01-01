import { ArtGrid, gridFaces, type ArtFace, type VoxelBox } from "@gammyverse/shared";

/** Scale single-cell faces to exact dimensions so thin cords survive grid rounding. */
export function fineDetailFaces(boxes: VoxelBox[]): ArtFace[] {
  return boxes.flatMap(([x, y, z, w, h, d, color]) => {
    const cell = new ArtGrid(1, 1, 1).set(0, 0, 0, Number.parseInt(color.slice(1), 16));
    const corner = ([u, v, t]: readonly number[]): [number, number, number] =>
      [x + Math.sign(u) * w / 2, y + (v > 0 ? h : 0), z + Math.sign(t) * d / 2];
    return gridFaces(cell, { underside: true }).map((face): ArtFace => {
      const [a, b, c, e] = face.corners;
      return { ...face, corners: [corner(a), corner(b), corner(c), corner(e)] };
    });
  });
}
