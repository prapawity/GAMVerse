/**
 * Clean voxel source views onto the voxel grid.
 * Reads assets/voxel-sources/<id>/{front,side,top}.png, writes public/assets/voxel/<id>/*.png
 * and src/assets/voxels/voxels.generated.json. Run by the pixel-sprites build.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { keyOutBackground, resampleMajority, trimTransparent } from "../../src/assets/pixelSprites/pixelSpriteCleanup.ts";
import { buildVoxelMesh, carveVoxels, VOXELS_PER_M } from "../../src/assets/voxels/voxelCarve.ts";
import { renderVoxelSprite } from "../../src/assets/voxels/voxelSprite.ts";
import { reduceViewColours } from "../../src/assets/voxels/voxelPalette.ts";
import { decodePng, encodePng } from "./png.ts";

type Source = { id: string; assets: string[]; widthM: number; depthM: number; heightM: number };

export type VoxelSpriteRotation = { file: string; widthPx: number; heightPx: number; groundOffsetM: number };

/** Returns 2D sprites (one per quarter turn) for every catalog asset that has a voxel model. */
export function buildVoxels(root: string): Record<string, VoxelSpriteRotation[]> {
  const sprites: Record<string, VoxelSpriteRotation[]> = {};
  const dir = join(root, "assets/voxel-sources");
  const sources = JSON.parse(readFileSync(join(dir, "sources.json"), "utf8")) as Source[];
  const manifest: Record<string, { id: string; nx: number; ny: number; nz: number; base: string; back?: boolean }> = {};
  for (const source of sources) {
    const views = ["front", "side", "top"] as const;
    if (!views.every(view => existsSync(join(dir, source.id, `${view}.png`)))) { console.warn(`voxel ${source.id}: views missing, props keep their sprite or model`); continue; }
    const nx = Math.max(1, Math.round(source.widthM * VOXELS_PER_M));
    const ny = Math.max(1, Math.round(source.heightM * VOXELS_PER_M));
    const nz = Math.max(1, Math.round(source.depthM * VOXELS_PER_M));
    const size = { front: [nx, ny], side: [nz, ny], top: [nx, nz], back: [nx, ny] } as const;
    const hasBack = existsSync(join(dir, source.id, "back.png"));
    const base = `/assets/voxel/${source.id}`;
    mkdirSync(join(root, "public", base), { recursive: true });
    const resampled = Object.fromEntries([...views, ...(hasBack ? ["back" as const] : [])].map(view => {
      const trimmed = trimTransparent(keyOutBackground(decodePng(readFileSync(join(dir, source.id, `${view}.png`)))));
      return [view, resampleMajority(trimmed, size[view][0], size[view][1])];
    }));
    // A small shared palette per model lets greedy meshing merge far more faces.
    const cleaned = reduceViewColours(resampled) as Parameters<typeof carveVoxels>[0];
    for (const [view, image] of Object.entries(cleaned)) writeFileSync(join(root, "public", base, `${view}.png`), encodePng(image as never));
    const dims = { nx, ny, nz };
    const solid = carveVoxels(cleaned, dims);
    const rotations = [0, 1, 2, 3].map(turn => {
      const sprite = renderVoxelSprite(cleaned, dims, solid, turn, VOXELS_PER_M);
      const file = `${base}/r${turn}.png`;
      writeFileSync(join(root, "public", file), encodePng(sprite));
      return { file, widthPx: sprite.width, heightPx: sprite.height, groundOffsetM: sprite.groundOffsetM };
    });
    for (const asset of source.assets) { manifest[asset] = { id: source.id, nx, ny, nz, base, ...(hasBack ? { back: true } : {}) }; sprites[asset] = rotations; }
    console.log(`voxel ${source.id}: ${nx}x${ny}x${nz}, ${buildVoxelMesh(cleaned, dims, solid).faceCount} quads -> ${source.assets.length} catalog asset(s)`);
  }
  writeFileSync(join(root, "src/assets/voxels/voxels.generated.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return sprites;
}
