/**
 * Generate the three orthographic views a voxel prop is carved from.
 *   CODEX_BIN=/path/to/codex pnpm --filter @gammyverse/client voxel-views:generate
 * Writes assets/voxel-sources/<id>/{front,side,top}.png; existing files are kept.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const VIEWS = {
  front: "FRONT elevation: camera straight in front at the object's mid height, looking at its front",
  side: "RIGHT SIDE elevation: camera straight at the object's right side; the object's FRONT faces the LEFT edge of the image and its back faces the right edge",
  top: "TOP plan view: camera straight above looking down; the object's FRONT is at the BOTTOM of the image",
  back: "BACK elevation: camera straight behind the object at mid height, looking at its back (the object's right side is on the image's LEFT)",
} as const;
const STYLE = [
  "original pixel-art game asset, strictly ORTHOGRAPHIC (no perspective, no 3/4 angle, no visible other faces)",
  "flat elevation like a technical drawing but in warm pixel-art colours with 2-3 tone shading",
  "in FRONT, SIDE and BACK views draw only the outer silhouette and the faces pointing at the camera: never show seats, cockpit, tabletop or any top surface from above in those views",
  "flat even lighting, no gradients, no horizontal stripes or speed lines, large clean colour areas",
  "crisp hard pixels, no anti-aliasing, no outline",
  "the object fills the image tightly, centred",
  "plain flat solid magenta #FF00FF background, no ground, no shadow, no text",
].join("; ");

type Source = { id: string; prompt: string };
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const repo = join(root, "../..");
const dir = join(root, "assets/voxel-sources");
const sources = JSON.parse(readFileSync(join(dir, "sources.json"), "utf8")) as Source[];
for (const source of sources) {
  mkdirSync(join(dir, source.id), { recursive: true });
  const missing = (Object.keys(VIEWS) as (keyof typeof VIEWS)[]).filter(view => !existsSync(join(dir, source.id, `${view}.png`)));
  if (!missing.length) continue;
  const list = missing.map((view, n) => `${n + 1}) ${VIEWS[view]} -> save as ./${relative(repo, join(dir, source.id, `${view}.png`))}`).join("\n");
  const prompt = `Use your image generation tool to create ${missing.length} separate images of the SAME object: ${source.prompt}. Keep colours, proportions and details identical across the views. Shared style: ${STYLE}.\nViews and where to save each generated PNG:\n${list}\nCopy each generated PNG to exactly that path. Do not modify any other file.`;
  console.log(`${source.id}: ${missing.join(", ")}`);
  try {
    execFileSync(process.env.CODEX_BIN ?? "codex", ["exec", "--skip-git-repo-check", "-s", "workspace-write", prompt], { cwd: repo, stdio: ["ignore", "ignore", "inherit"], timeout: 20 * 60 * 1000 });
  } catch (error) { console.error(`failed: ${(error as Error).message}`); }
}
