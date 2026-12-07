/**
 * Generate missing source art with Codex's image tool, a few sprites per run.
 *   CODEX_BIN=/path/to/codex pnpm --filter @gammyverse/client pixel-sprites:generate
 * Only sources whose PNG is missing are generated; delete a PNG to regenerate it.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const BATCH_SIZE = 6;
const STYLE = [
  "original pixel-art game sprite for a cozy top-down office game",
  "top-down 3/4 view: front face visible, top face foreshortened, like classic top-down RPG furniture",
  "crisp hard pixels, no anti-aliasing, no blur, no gradients",
  "light from the top-left, 3-4 tone shading per material",
  "1px outline in a darker shade of the fill colour, not black",
  "warm, slightly muted palette",
  "exactly one object, centred, filling most of the image",
  "plain flat solid magenta #FF00FF background, no ground, no cast shadow, no text",
].join("; ");

type Source = { id: string; source: string; prompt?: string };
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const repo = join(root, "../..");
const sourceDir = join(root, "assets/pixel-sources");
const sources = (JSON.parse(readFileSync(join(sourceDir, "sources.json"), "utf8")) as Source[]).filter(s => s.prompt && !existsSync(join(sourceDir, s.source)));
console.log(`${sources.length} sprite(s) to generate`);
for (let i = 0; i < sources.length; i += BATCH_SIZE) {
  const batch = sources.slice(i, i + BATCH_SIZE);
  const list = batch.map((s, n) => `${n + 1}) ${s.prompt} -> save as ./${relative(repo, join(sourceDir, s.source))}`).join("\n");
  const prompt = `Use your image generation tool to create ${batch.length} separate images, one per object, each in this shared style: ${STYLE}.\nObjects and where to save each generated PNG:\n${list}\nCopy each generated PNG to exactly that path. Do not modify any other file.`;
  console.log(`batch ${i / BATCH_SIZE + 1}: ${batch.map(s => s.id).join(", ")}`);
  try {
    execFileSync(process.env.CODEX_BIN ?? "codex", ["exec", "--skip-git-repo-check", "-s", "workspace-write", prompt], { cwd: repo, stdio: ["ignore", "ignore", "inherit"], timeout: 20 * 60 * 1000 });
  } catch (error) { console.error(`batch failed: ${(error as Error).message}`); }
  for (const s of batch) console.log(`  ${s.id}: ${existsSync(join(sourceDir, s.source)) ? "ok" : "MISSING"}`);
}
