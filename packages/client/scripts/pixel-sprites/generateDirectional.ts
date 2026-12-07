/**
 * Generate four-facing 2D sprites (Gather-style 3/4 view) for props whose facing matters, with Codex's image tool.
 *   CODEX_BIN=/path/to/codex pnpm --filter @gammyverse/client directional-sprites:generate
 * Writes assets/pixel-sources/directional/<id>/r0..r3.png; delete a folder to regenerate it. r<n> matches a prop
 * rotated by n quarter turns (rotation.y = n * PI/2) seen by the 2D camera, which looks north from the south.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const FACINGS = [
  "its FRONT faces the viewer (towards the bottom of the image)",
  "its FRONT faces the RIGHT edge of the image (we see its left side)",
  "its BACK faces the viewer (its front points to the top of the image)",
  "its FRONT faces the LEFT edge of the image (we see its right side)",
] as const;
const STYLE = [
  "original pixel-art game sprite for a cozy top-down office game, like Gather Town furniture",
  "top-down 3/4 view from the south, camera above and in front: top face foreshortened, near face visible",
  "crisp hard pixels, no anti-aliasing, no blur, no gradients, flat even lighting, 3 tones per material",
  "1px outline in a darker shade of the fill colour, not black",
  "exactly one object, centred, filling most of the image",
  "plain flat solid magenta #FF00FF background, no ground, no cast shadow, no text",
].join("; ");

type Source = { id: string; prompt: string };
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const repo = join(root, "../..");
const dir = join(root, "assets/pixel-sources/directional");
const sources = JSON.parse(readFileSync(join(dir, "sources.json"), "utf8")) as Source[];
for (const source of sources) {
  const missing = FACINGS.map((facing, turn) => ({ facing, path: join(dir, source.id, `r${turn}.png`) })).filter(view => !existsSync(view.path));
  if (!missing.length) continue;
  const list = missing.map(view => `- ${view.facing} -> save as ./${relative(repo, view.path)}`).join("\n");
  const prompt = `Use your image generation tool to create ${missing.length} separate images of the SAME object: ${source.prompt}. Keep colours, proportions and details identical; only the facing changes. Shared style: ${STYLE}.\nFacings and where to save each generated PNG:\n${list}\nCreate the folder if needed and copy each generated PNG to exactly that path. Do not modify any other file.`;
  console.log(`${source.id}: ${missing.length} facing(s)`);
  try {
    execFileSync(process.env.CODEX_BIN ?? "codex", ["exec", "--skip-git-repo-check", "-s", "workspace-write", prompt], { cwd: repo, stdio: ["ignore", "ignore", "inherit"], timeout: 30 * 60 * 1000 });
  } catch (error) { console.error(`${source.id} failed: ${(error as Error).message}`); }
}
