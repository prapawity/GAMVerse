/**
 * Build game sprites from generated source art.
 *   pnpm --filter @gammyverse/client pixel-sprites
 * Reads assets/pixel-sources/sources.json, writes cleaned PNGs to
 * public/assets/pixel/ and the runtime manifest src/assets/pixelSprites/sprites.generated.json.
 */
import { outline } from "../../src/assets/voxels/voxelSprite.ts";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanPixelSprite, findScreenRect, PIXEL_SPRITE_PX_PER_M } from "../../src/assets/pixelSprites/pixelSpriteCleanup.ts";
import { decodePng, encodePng } from "./png.ts";
import { buildVoxels } from "./buildVoxels.ts";

type Rect = { x: number; y: number; w: number; h: number };
type Source = { id: string; source: string; heightM: number; assets: string[]; animation?: string; screenRect?: Rect; facing?: "fixed" };
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const sources = JSON.parse(readFileSync(join(root, "assets/pixel-sources/sources.json"), "utf8")) as Source[];
const manifest: Record<string, { file: string; widthPx: number; heightPx: number; pxPerM: number; animation?: string; screenRect?: Rect; facing?: "fixed"; rotations?: { file: string; widthPx: number; heightPx: number; groundOffsetM: number }[] }> = {};
for (const source of sources) {
  const path = join(root, "assets/pixel-sources", source.source);
  if (!existsSync(path)) { console.warn(`${source.id}: source missing, props keep their old model`); continue; }
  // Same 1 px darker-tone outline as the voxel renders, so every 2D sprite reads as one set.
  const sprite = outline(cleanPixelSprite(decodePng(readFileSync(path)), source.heightM));
  const screenRect = source.animation === "screen" ? source.screenRect ?? findScreenRect(sprite) : undefined;
  const file = `/assets/pixel/${source.id}.png`;
  writeFileSync(join(root, "public", file), encodePng(sprite));
  for (const asset of source.assets) manifest[asset] = { file, widthPx: sprite.width, heightPx: sprite.height, pxPerM: PIXEL_SPRITE_PX_PER_M, ...(source.animation ? { animation: source.animation } : {}), ...(screenRect ? { screenRect } : {}), ...(source.facing ? { facing: source.facing } : {}) };
  console.log(`${source.id}: ${sprite.width}x${sprite.height}px -> ${source.assets.length} catalog asset(s)`);
}
// Voxel models render their own 2D sprites (four turns). They replace the hand-drawn pixel sprite only where facing
// matters (seats, beds, desks, vehicles...): a round lamp or a bin looks better as the cleaner generated pixel art,
// which matches the rest of the 2D map.
const SPRITE_PREFERRED_IN_2D = new Set(["lamp-floor", "lamp-table", "trash-can", "bin-park", "street-light", "clay-pot", "barrel", "cake", "books-stack", "board-games", "table-coffee", "water-cooler", "laptop", "keyboard", "podium"]);
const spritePreferredAssets = new Set(sources.filter((source) => SPRITE_PREFERRED_IN_2D.has(source.id)).flatMap((source) => source.assets));
for (const [asset, rotations] of Object.entries(buildVoxels(root))) {
  if (spritePreferredAssets.has(asset) && manifest[asset]) continue;
  const first = rotations[0]!;
  manifest[asset] = { file: first.file, widthPx: first.widthPx, heightPx: first.heightPx, pxPerM: PIXEL_SPRITE_PX_PER_M, rotations };
}
writeFileSync(join(root, "src/assets/pixelSprites/sprites.generated.json"), `${JSON.stringify(manifest, null, 2)}\n`);
