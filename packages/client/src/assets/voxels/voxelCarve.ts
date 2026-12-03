/**
 * Pure voxel carving from three orthographic pixel views (front, right side,
 * top), each already resampled to the voxel grid. A voxel is solid when all
 * three views are opaque where it projects; each exposed face takes its colour
 * from the view that looks at it.
 *
 * Grid axes: x left->right (as seen from the front), y bottom->top,
 * z back->front. Views: front (x, y), side with the object's front on the image's
 * left (z, y), top with the front at the image's bottom (x, z).
 */
import type { RgbaImage } from "../pixelSprites/pixelSpriteCleanup";

export const VOXELS_PER_M = 32;
export type VoxelDims = { nx: number; ny: number; nz: number };
/** `back` is optional: without it, back faces reuse the front view. */
export type VoxelViews = { front: RgbaImage; side: RgbaImage; top: RgbaImage; back?: RgbaImage };
export type VoxelMeshData = { positions: Float32Array; normals: Float32Array; colors: Float32Array; indices: Uint32Array; faceCount: number };

const opaque = (image: RgbaImage, col: number, row: number) => image.data[(row * image.width + col) * 4 + 3]! >= 128;
const frontPixel = (d: VoxelDims, x: number, y: number) => [x, d.ny - 1 - y] as const;
const sidePixel = (d: VoxelDims, z: number, y: number) => [d.nz - 1 - z, d.ny - 1 - y] as const;
const topPixel = (_d: VoxelDims, x: number, z: number) => [x, z] as const;

export function carveVoxels(views: VoxelViews, d: VoxelDims): Uint8Array {
  const solid = new Uint8Array(d.nx * d.ny * d.nz);
  for (let z = 0; z < d.nz; z += 1) for (let y = 0; y < d.ny; y += 1) for (let x = 0; x < d.nx; x += 1) {
    if (opaque(views.front, ...frontPixel(d, x, y)) && opaque(views.side, ...sidePixel(d, z, y)) && opaque(views.top, ...topPixel(d, x, z)))
      solid[(z * d.ny + y) * d.nx + x] = 1;
  }
  return solid;
}

/** Colour of one exposed voxel face, read from the view that looks at it. */
export function voxelFaceColour(views: VoxelViews, d: VoxelDims, x: number, y: number, z: number, normal: readonly [number, number, number]): [number, number, number] {
  // The back view is seen from behind, so its columns run right-to-left in grid x.
  const [image, [col, row]] = normal[2] < 0 && views.back ? [views.back, [d.nx - 1 - x, d.ny - 1 - y] as const]
    : normal[2] !== 0 ? [views.front, frontPixel(d, x, y)] : normal[0] !== 0 ? [views.side, sidePixel(d, z, y)] : [views.top, topPixel(d, x, z)];
  const o = (row * image.width + col) * 4;
  // A back-view pixel can be empty where the AI drew a slightly different outline; fall back to the front view.
  if (image === views.back && image.data[o + 3]! < 128) return voxelFaceColour({ ...views, back: undefined }, d, x, y, z, normal);
  return [image.data[o]!, image.data[o + 1]!, image.data[o + 2]!];
}

/** Side faces this short (in voxels) on top of a surface are steps of a sloped top, not walls. */
const STEP_RISER_VOXELS = 3;

/**
 * Colour of an exposed face of a carved solid. Carving from orthographic views turns a sloped or curved top (a car's
 * cockpit, a chair seat) into small steps; their short vertical risers would take the front or side view's colours and
 * stripe across the top. A riser that crowns a step (nothing above it, solid floor just past it) takes the top view's
 * colour instead, so the stepped surface reads as one.
 */
export function exposedFaceColour(views: VoxelViews, d: VoxelDims, solid: Uint8Array, x: number, y: number, z: number, normal: readonly [number, number, number]): [number, number, number] {
  if (normal[1] === 0) {
    const at = (px: number, py: number, pz: number) => px >= 0 && py >= 0 && pz >= 0 && px < d.nx && py < d.ny && pz < d.nz && solid[(pz * d.ny + py) * d.nx + px] === 1;
    const nx = x + normal[0], nz = z + normal[2];
    let floor = 0;
    for (let k = 1; k <= STEP_RISER_VOXELS && !floor; k += 1) if (at(nx, y - k, nz)) floor = k;
    if (!at(x, y + 1, z) && floor) return voxelFaceColour(views, d, x, y, z, [0, 1, 0]);
  }
  return voxelFaceColour(views, d, x, y, z, normal);
}

const DIRECTIONS: ReadonlyArray<readonly [number, number, number]> = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/**
 * Greedy-meshed exposed faces: neighbouring faces with the same direction and
 * colour merge into one rectangle, so flat surfaces cost two triangles instead
 * of two per voxel. Centred on x/z, base at y = 0, in metres; colours 0..1 sRGB.
 */
export function buildVoxelMesh(views: VoxelViews, d: VoxelDims, solid: Uint8Array, voxelM = 1 / VOXELS_PER_M): VoxelMeshData {
  const size = [d.nx, d.ny, d.nz];
  const at = (p: number[]) => p[0]! >= 0 && p[1]! >= 0 && p[2]! >= 0 && p[0]! < d.nx && p[1]! < d.ny && p[2]! < d.nz && solid[(p[2]! * d.ny + p[1]!) * d.nx + p[0]!] === 1;
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
  const offset = [-d.nx / 2, 0, -d.nz / 2];
  for (const normal of DIRECTIONS) {
    const axis = normal.findIndex(v => v !== 0);
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    const mask = new Int32Array(size[u]! * size[v]!);
    for (let slice = 0; slice < size[axis]!; slice += 1) {
      mask.fill(0);
      for (let j = 0; j < size[v]!; j += 1) for (let i = 0; i < size[u]!; i += 1) {
        const p = [0, 0, 0]; p[axis] = slice; p[u] = i; p[v] = j;
        if (!at(p) || at([p[0]! + normal[0], p[1]! + normal[1], p[2]! + normal[2]])) continue;
        const [r, g, b] = exposedFaceColour(views, d, solid, p[0]!, p[1]!, p[2]!, normal);
        mask[j * size[u]! + i] = ((r << 16) | (g << 8) | b) + 1;
      }
      for (let j = 0; j < size[v]!; j += 1) for (let i = 0; i < size[u]!;) {
        const key = mask[j * size[u]! + i]!;
        if (!key) { i += 1; continue; }
        let w = 1;
        while (i + w < size[u]! && mask[j * size[u]! + i + w] === key) w += 1;
        let h = 1;
        grow: while (j + h < size[v]!) {
          for (let k = 0; k < w; k += 1) if (mask[(j + h) * size[u]! + i + k] !== key) break grow;
          h += 1;
        }
        for (let dj = 0; dj < h; dj += 1) mask.fill(0, (j + dj) * size[u]! + i, (j + dj) * size[u]! + i + w);
        const plane = slice + (normal[axis]! > 0 ? 1 : 0);
        const corner = (cu: number, cv: number) => { const p = [0, 0, 0]; p[axis] = plane; p[u] = cu; p[v] = cv; return p.map((value, n) => (value + offset[n]!) * voxelM); };
        let quad = [corner(i, j), corner(i + w, j), corner(i + w, j + h), corner(i, j + h)];
        // Keep counter-clockwise winding seen from outside.
        const e1 = quad[1]!.map((value, n) => value - quad[0]![n]!), e2 = quad[3]!.map((value, n) => value - quad[0]![n]!);
        const cross = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
        if (cross[0]! * normal[0] + cross[1]! * normal[1] + cross[2]! * normal[2] < 0) quad = [quad[0]!, quad[3]!, quad[2]!, quad[1]!];
        const rgb = [((key - 1) >> 16) & 255, ((key - 1) >> 8) & 255, (key - 1) & 255].map(c => c / 255);
        const base = positions.length / 3;
        for (const point of quad) { positions.push(...point); normals.push(...normal); colors.push(...rgb); }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        i += w;
      }
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), colors: new Float32Array(colors), indices: new Uint32Array(indices), faceCount: indices.length / 6 };
}

