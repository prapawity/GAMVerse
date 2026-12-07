/**
 * Pure 2D sprite render of a carved voxel model, for the 2D map: the same 3/4
 * view as the hand-made sprites (camera south of the object, looking north and
 * down), one sprite per quarter turn so props rotate in 2D like in 3D.
 *
 * Rendered at 2 px per voxel (top faces 1 px deep, fronts 2 px tall), then
 * majority-downsampled to 1 px per voxel and outlined.
 */
import { resampleMajority, type RgbaImage } from "../pixelSprites/pixelSpriteCleanup";
import { exposedFaceColour, type VoxelDims, type VoxelViews } from "./voxelCarve";

const SCALE = 2;
const FRONT_SHADE = 0.86;
const OUTLINE_SHADE = 0.42;

type Face = { x: number; y: number; z: number; top: boolean; rgb: [number, number, number] };

/** Rotate grid-centred coordinates like three.js `rotation.y = quarterTurns * PI/2`. */
function rotate(x: number, z: number, quarterTurns: number): [number, number] {
  switch (((quarterTurns % 4) + 4) % 4) {
    case 1: return [z, -x];
    case 2: return [-x, -z];
    case 3: return [-z, x];
    default: return [x, z];
  }
}
const rotateNormal = (n: readonly [number, number, number], q: number): [number, number, number] => { const [x, z] = rotate(n[0], n[2], q); return [x, n[1], z]; };

export type VoxelSprite = RgbaImage & { /** Metres from the prop centre to the sprite's bottom edge (its front). */ groundOffsetM: number };

export function renderVoxelSprite(views: VoxelViews, d: VoxelDims, solid: Uint8Array, quarterTurns: number, voxelsPerM: number): VoxelSprite {
  const at = (x: number, y: number, z: number) => x >= 0 && y >= 0 && z >= 0 && x < d.nx && y < d.ny && z < d.nz && solid[(z * d.ny + y) * d.nx + x] === 1;
  const faces: Face[] = [];
  const NORMALS: ReadonlyArray<readonly [number, number, number]> = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]];
  for (let z = 0; z < d.nz; z += 1) for (let y = 0; y < d.ny; y += 1) for (let x = 0; x < d.nx; x += 1) {
    if (!at(x, y, z)) continue;
    for (const n of NORMALS) {
      if (at(x + n[0], y + n[1], z + n[2])) continue;
      const turned = rotateNormal(n, quarterTurns);
      const top = turned[1] === 1;
      if (!top && turned[2] !== 1) continue; // only faces pointing at the camera (up or south) show
      const [rx, rz] = rotate(x + 0.5 - d.nx / 2, z + 0.5 - d.nz / 2, quarterTurns);
      const rgb = exposedFaceColour(views, d, solid, x, y, z, n);
      faces.push({ x: rx, y, z: rz, top, rgb: top ? rgb : rgb.map(c => Math.round(c * FRONT_SHADE)) as [number, number, number] });
    }
  }
  if (!faces.length) return { width: 0, height: 0, data: new Uint8ClampedArray(), groundOffsetM: 0 };
  // Screen: x right; y down = -height*2 + depth*1 (top faces foreshortened to half).
  const sx = (f: Face) => Math.round((f.x - 0.5) * SCALE);
  const sy = (f: Face) => Math.round(-f.y * SCALE + (f.z - 0.5) * (SCALE / 2)) - (f.top ? SCALE / 2 : 0);
  const minX = Math.min(...faces.map(sx)), maxX = Math.max(...faces.map(sx)) + SCALE;
  const minY = Math.min(...faces.map(sy)), maxY = Math.max(...faces.map(f => sy(f) + (f.top ? SCALE / 2 : SCALE)));
  const width = maxX - minX, height = maxY - minY;
  const big = new Uint8ClampedArray(width * height * 4);
  // Painter's order: far (north) first, then low to high, so near and upper faces win.
  faces.sort((a, b) => a.z - b.z || a.y - b.y || Number(a.top) - Number(b.top));
  for (const f of faces) {
    const x0 = sx(f) - minX, y0 = sy(f) - minY, h = f.top ? SCALE / 2 : SCALE;
    for (let dy = 0; dy < h; dy += 1) for (let dx = 0; dx < SCALE; dx += 1) big.set([...f.rgb, 255], ((y0 + dy) * width + x0 + dx) * 4);
  }
  const small = resampleMajority({ width, height, data: big }, Math.round(width / SCALE), Math.round(height / SCALE));
  const outlined = outline(small);
  const frontZ = Math.max(...faces.map(f => f.z)) + 0.5;
  return { ...outlined, groundOffsetM: frontZ / voxelsPerM };
}

/** 1 px outline in a darker tone of the neighbouring sprite pixel, matching the generated sprites. */
export function outline(image: RgbaImage): RgbaImage {
  const width = image.width + 2, height = image.height + 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < image.height; y += 1) data.set(image.data.subarray(y * image.width * 4, (y + 1) * image.width * 4), ((y + 1) * width + 1) * 4);
  const source = new Uint8ClampedArray(data);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const o = (y * width + x) * 4;
    if (source[o + 3]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx!, ny = y + dy!;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const n = (ny * width + nx) * 4;
      if (!source[n + 3]) continue;
      data.set([source[n]! * OUTLINE_SHADE, source[n + 1]! * OUTLINE_SHADE, source[n + 2]! * OUTLINE_SHADE, 255], o);
      break;
    }
  }
  return { width, height, data };
}
