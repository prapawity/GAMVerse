import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, writeFile, rm, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildPrecachePlan,
  filterPrecacheManifest,
  type BuildChunk,
  type BuildOutput,
} from "./precachePlan";

const chunk = (
  fileName: string,
  rest: Partial<BuildChunk> = {},
): BuildChunk => ({
  type: "chunk",
  fileName,
  isEntry: false,
  imports: [],
  dynamicImports: [],
  ...rest,
});
function fixture(): Record<string, BuildOutput> {
  const items: BuildOutput[] = [
    chunk("assets/main.js", {
      isEntry: true,
      imports: ["assets/shared.js"],
      dynamicImports: [
        "assets/world.js",
        "assets/preview.js",
        "assets/voice.js",
      ],
      code: '"modelBuilder.worker-x.js" "spriteBaker.worker-y.js"',
      viteMetadata: { importedCss: ["assets/main.css", "assets/common.css"] },
    }),
    chunk("assets/shared.js"),
    chunk("assets/world.js", {
      facadeModuleId: "/repo/src/world/WorldCanvas.tsx",
      imports: ["assets/three.js", "assets/main.js", "assets/voice-shared.js"],
      dynamicImports: ["assets/models.js"],
      code: '"modelBuilder.worker-x.js"',
      viteMetadata: { importedCss: ["assets/world.css", "assets/common.css"] },
    }),
    chunk("assets/preview.js", {
      facadeModuleId: "/repo/src/world/CharacterPreview3D.tsx",
      imports: ["assets/three.js", "assets/shared.js"],
    }),
    chunk("assets/three.js", {
      modules: { "/repo/node_modules/three/src/Three.js": {} },
    }),
    chunk("assets/models.js"),
    chunk("assets/voice.js", {
      imports: ["assets/shared.js", "assets/voice-shared.js"],
      dynamicImports: ["assets/livekit.js"],
      code: '"audio.worklet-hash.js" "rnnoise-hash.wasm"',
    }),
    chunk("assets/livekit.js"),
    chunk("assets/voice-shared.js"),
    chunk("assets/unsafe-wrapper.js", {
      dynamicImports: ["assets/preview.js"],
    }),
    ...[
      "main.css",
      "common.css",
      "world.css",
      "modelBuilder.worker-x.js",
      "spriteBaker.worker-y.js",
      "groundPainter.worker-z.js",
      "audio.worklet-hash.js",
      "rnnoise-hash.wasm",
    ].map((file) => ({ type: "asset" as const, fileName: `assets/${file}` })),
  ];
  return Object.fromEntries(items.map((item) => [item.fileName, item]));
}

test("precache retains the entry, static CSS and shared code plus non-3D lazy voice and 2D workers", () => {
  const keep = buildPrecachePlan(fixture());
  for (const file of [
    "main.js",
    "shared.js",
    "main.css",
    "common.css",
    "voice.js",
    "livekit.js",
    "voice-shared.js",
    "spriteBaker.worker-y.js",
    "groundPainter.worker-z.js",
    "audio.worklet-hash.js",
  ])
    assert.ok(keep.has(`assets/${file}`), file);
  for (const file of [
    "world.js",
    "preview.js",
    "three.js",
    "models.js",
    "world.css",
    "modelBuilder.worker-x.js",
    "unsafe-wrapper.js",
    "rnnoise-hash.wasm",
  ])
    assert.equal(keep.has(`assets/${file}`), false, file);
});
test("manifest filtering preserves index and icons without adding auth, custom models or office data", () => {
  const keep = buildPrecachePlan(fixture());
  const entries = [
    "index.html",
    "favicon.svg",
    "app-icon-192.png",
    "/assets/main.js",
    "assets/three.js",
    "assets/rnnoise-hash.wasm",
    "assets/modelBuilder.worker-x.js",
    "/auth/models/custom-one/model",
    "/api/office",
    "/offices/one/chat",
  ].map((url) => ({ url, revision: "hash" }));
  assert.deepEqual(
    filterPrecacheManifest(entries, keep).map((entry) => entry.url),
    ["index.html", "favicon.svg", "app-icon-192.png", "/assets/main.js"],
  );
});
test("an accidental static Three dependency fails rather than prefetching it", () => {
  const output = fixture();
  (output["assets/main.js"] as BuildChunk).imports = ["assets/three.js"];
  assert.throws(
    () => buildPrecachePlan(output),
    /3D code is still a static entry dependency.*three/,
  );
});

test("a real Vite output keeps initial CSS and a 2D worker while excluding renderer chunks and their 3D worker", async () => {
  const root = await realpath(
    await mkdtemp(join(tmpdir(), "gamverse-precache-fixture-")),
  );
  try {
    await mkdir(join(root, "world"));
    const sources: Record<string, string> = {
      "index.html":
        '<button>3D</button><script type="module" src="/main.ts"></script>',
      "main.ts":
        'import "./base.css"; new Worker(new URL("./spriteBaker.worker.ts", import.meta.url), {type:"module"}); document.querySelector("button").onclick = () => import("./world/WorldCanvas.ts"); document.body.ondblclick = () => import("./voice.ts");',
      "base.css": "body { color: black; }",
      "world/WorldCanvas.ts":
        'import { engine } from "../engine.ts"; new Worker(new URL("../modelBuilder.worker.ts", import.meta.url), {type:"module"}); console.log(engine);',
      "engine.ts": 'export const engine = "3D engine";',
      "voice.ts": 'console.log("voice available offline");',
      "spriteBaker.worker.ts": 'self.onmessage = () => self.postMessage("2D");',
      "modelBuilder.worker.ts":
        'self.onmessage = () => self.postMessage("3D");',
    };
    for (const [file, source] of Object.entries(sources))
      await writeFile(join(root, file), source);
    const { build } = await import("vite");
    const result = await build({
      root,
      configFile: false,
      logLevel: "silent",
      build: { write: false, minify: false },
    });
    assert.ok(!Array.isArray(result) && "output" in result);
    const output = Object.fromEntries(
      result.output.map((item) => [item.fileName, item]),
    );
    const keep = buildPrecachePlan(output);
    const files = result.output.map((item) => item.fileName);
    const worker2d = files.find((file) => file.includes("spriteBaker.worker"))!,
      worker3d = files.find((file) => file.includes("modelBuilder.worker"))!;
    assert.ok(worker2d);
    assert.ok(worker3d);
    assert.ok(keep.has(worker2d));
    assert.equal(keep.has(worker3d), false);
    const world = result.output.find(
      (item) =>
        item.type === "chunk" &&
        item.facadeModuleId?.endsWith("WorldCanvas.ts"),
    )!;
    assert.equal(keep.has(world.fileName), false);
    assert.ok(files.some((file) => file.endsWith(".css") && keep.has(file)));
    assert.ok(files.some((file) => /voice-/.test(file) && keep.has(file)));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
