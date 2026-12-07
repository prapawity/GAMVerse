/**
 * Writes src/assets/boxModels/shipPalettes.generated.json: each ship prop's box-model colours, read from its pixel sprite.
 *   pnpm --filter @gammyverse/client ship-palettes
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng } from "./png";
import { spritePalette } from "../../src/assets/boxModels/spritePalette";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const manifest = JSON.parse(readFileSync(join(root, "src/assets/pixelSprites/sprites.generated.json"), "utf8")) as Record<string, { file: string }>;
const out: Record<string, [string, string, string]> = {};
for (const [asset, entry] of Object.entries(manifest).sort()) {
  if (!asset.startsWith("ship-")) continue;
  const palette = spritePalette(decodePng(readFileSync(join(root, "public", entry.file))));
  if (palette) out[asset] = palette;
}
writeFileSync(join(root, "src/assets/boxModels/shipPalettes.generated.json"), `${JSON.stringify(out)}\n`);
console.log(`${Object.keys(out).length} ship palettes`);
