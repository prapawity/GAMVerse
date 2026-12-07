/**
 * Projects a prop's pixel sprite onto its 3D box model, like a slide projector at the angle the sprite was drawn from
 * (a front view tilted down, so the top shows above the front). Front and top faces then carry the drawn art; side
 * faces pick up the sprite's edge pixels. Pure: model-space position in, texture UV out.
 */
export type ModelBounds = { minX: number; maxX: number; height: number; minZ: number; maxZ: number };

/** How much of the depth shows above the front, per metre of depth, at most (a steeper tilt would squash the front). */
const MAX_TILT = 1.2;

export type SpriteProjection = { minX: number; width: number; maxZ: number; tilt: number; span: number };

/** Fits the sprite's aspect (widthPx / heightPx) over the model: the extra height of the sprite is the visible top. */
export function spriteProjection(bounds: ModelBounds, spriteAspect: number): SpriteProjection {
  const width = Math.max(bounds.maxX - bounds.minX, 1e-3), depth = Math.max(bounds.maxZ - bounds.minZ, 1e-3);
  const spriteHeight = width / Math.max(spriteAspect, 1e-3);
  const tilt = Math.min(MAX_TILT, Math.max(0, (spriteHeight - bounds.height) / depth));
  return { minX: bounds.minX, width, maxZ: bounds.maxZ, tilt, span: Math.max(bounds.height + depth * tilt, 1e-3) };
}

/** UV of a model-space point: u runs left to right, v bottom (front foot) to top (back top), as three.js samples it. */
export function projectSpriteUv(p: SpriteProjection, x: number, y: number, z: number): [number, number] {
  return [(x - p.minX) / p.width, (y + (p.maxZ - z) * p.tilt) / p.span];
}

/** One drawn view of the prop: view k shows the prop turned by k quarter turns (rotation.y = k * PI/2), seen from +z. */
export type SpriteView = { widthPx: number; heightPx: number };

/**
 * UVs for a whole model into an atlas of its views laid side by side (cells sized to the largest view, each view
 * standing at its cell's bottom-left). A face takes the view that looks straight at it; top faces take view 0. Faces
 * no view looks at get UV (-1, -1), which the material shows as plain box colour.
 * `baseTurns` turns the model before matching (2 for seats, whose front is -z while their view 0 shows the front).
 */
export function atlasSpriteUvs(positions: ArrayLike<number>, normals: ArrayLike<number>, views: readonly SpriteView[], baseTurns = 0): Float32Array {
  const count = positions.length / 3;
  const cellW = Math.max(...views.map((v) => v.widthPx)), cellH = Math.max(...views.map((v) => v.heightPx));
  const turn = (k: number, x: number, z: number): [number, number] => {
    const a = ((k + baseTurns) * Math.PI) / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    return [x * c + z * s, -x * s + z * c];
  };
  const projections = views.map((view, k) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, height = 0;
    for (let i = 0; i < count; i += 1) {
      const [x, z] = turn(k, positions[i * 3]!, positions[i * 3 + 2]!);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      height = Math.max(height, positions[i * 3 + 1]!);
    }
    return spriteProjection({ minX, maxX, height, minZ, maxZ }, view.widthPx / view.heightPx);
  });
  const uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    const nx = normals[i * 3]!, ny = normals[i * 3 + 1]!, nz = normals[i * 3 + 2]!;
    const k = ny > 0.5 ? 0 : views.findIndex((_, k) => turn(k, nx, nz)[1] > 0.5);
    if (k < 0) { uv[i * 2] = -1; uv[i * 2 + 1] = -1; continue; }
    const [x, z] = turn(k, positions[i * 3]!, positions[i * 3 + 2]!);
    const [u, v] = projectSpriteUv(projections[k]!, x, positions[i * 3 + 1]!, z);
    uv[i * 2] = (k * cellW + u * views[k]!.widthPx) / (views.length * cellW);
    uv[i * 2 + 1] = (v * views[k]!.heightPx) / cellH;
  }
  return uv;
}
