/** Only build output relationships: no source-name allowlist for ordinary app or media chunks. */
export interface BuildChunk {
  type: "chunk";
  fileName: string;
  isEntry: boolean;
  facadeModuleId?: string | null;
  imports: readonly string[];
  dynamicImports: readonly string[];
  modules?: Record<string, unknown>;
  code?: string;
  viteMetadata?: {
    importedCss?: Iterable<string>;
    importedAssets?: Iterable<string>;
  };
}
export interface BuildAsset {
  type: "asset";
  fileName: string;
}
export type BuildOutput = BuildChunk | BuildAsset;
const THREE_MODULE =
  /(?:^|\/)node_modules\/(?:three|@react-three\/[^/]+|@pixiv\/three-vrm)(?:\/|$)/;
const THREE_ENTRY = /\/world\/(?:WorldCanvas|CharacterPreview3D)\.tsx?(?:\?|$)/;
const THREE_WORKER = /(?:^|\/)modelBuilder\.worker(?:-[^/]*)?\.js$/;
const MAP_WORKER =
  /(?:^|\/)(?:spriteBaker|groundPainter)\.worker(?:-[^/]*)?\.js$/;
const CODE_ASSET = /\.js$/;
const normalized = (id: string) => id.replaceAll("\\", "/");
const owns3d = (chunk: BuildChunk) =>
  [chunk.facadeModuleId ?? "", ...Object.keys(chunk.modules ?? {})].some(
    (id) =>
      THREE_ENTRY.test(normalized(id)) || THREE_MODULE.test(normalized(id)),
  );

/** Keep shared static dependencies and non-3D lazy features; remove the complete optional renderer graph. */
export function buildPrecachePlan(
  output: Readonly<Record<string, BuildOutput>>,
): ReadonlySet<string> {
  const chunks = new Map(
    Object.values(output)
      .filter((item): item is BuildChunk => item.type === "chunk")
      .map((item) => [item.fileName, item]),
  );
  const assets = Object.values(output).filter(
    (item): item is BuildAsset => item.type === "asset",
  );
  const walk = (
    roots: Iterable<string>,
    dynamic: boolean,
    stop = new Set<string>(),
  ) => {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file) || stop.has(file)) return;
      const chunk = chunks.get(file);
      if (!chunk) return;
      seen.add(file);
      for (const next of [
        ...chunk.imports,
        ...(dynamic ? chunk.dynamicImports : []),
      ])
        visit(next);
    };
    for (const root of roots) visit(root);
    return seen;
  };
  const entry = walk(
    [...chunks.values()]
      .filter((chunk) => chunk.isEntry)
      .map((chunk) => chunk.fileName),
    false,
  );
  for (const file of entry)
    if (owns3d(chunks.get(file)!))
      throw new Error(`3D code is still a static entry dependency: ${file}`);
  // Cut optional renderer roots, not every dependency they share with an independent lazy feature.
  const delayed = new Set(
    [...chunks.values()].filter(owns3d).map((chunk) => chunk.fileName),
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const chunk of chunks.values()) {
      if (entry.has(chunk.fileName) || delayed.has(chunk.fileName)) continue;
      if (
        [...chunk.imports, ...chunk.dynamicImports].some((file) =>
          delayed.has(file),
        )
      ) {
        delayed.add(chunk.fileName);
        changed = true;
      }
    }
  }
  const safe = walk(
    [...chunks.values()]
      .filter((chunk) => chunk.isEntry)
      .map((chunk) => chunk.fileName),
    true,
    delayed,
  );
  const referencedAssets = (files: Iterable<string>) => {
    const found = new Set<string>();
    for (const file of files) {
      const chunk = chunks.get(file)!;
      for (const css of chunk.viteMetadata?.importedCss ?? []) found.add(css);
      for (const asset of chunk.viteMetadata?.importedAssets ?? [])
        found.add(asset);
      // Worker/worklet URLs are emitted as assets, rather than Rollup chunk imports.
      for (const asset of assets)
        if (
          CODE_ASSET.test(asset.fileName) &&
          chunk.code?.includes(asset.fileName.split("/").at(-1)!)
        )
          found.add(asset.fileName);
    }
    return found;
  };
  const blockedAssets = referencedAssets(
    [...chunks.keys()].filter((file) => !safe.has(file)),
  );
  const keep = new Set(safe);
  const directAssets = new Set<string>();
  for (const file of safe) {
    const chunk = chunks.get(file)!;
    for (const asset of [
      ...(chunk.viteMetadata?.importedCss ?? []),
      ...(chunk.viteMetadata?.importedAssets ?? []),
    ])
      directAssets.add(asset);
  }
  for (const asset of referencedAssets(safe))
    if (!blockedAssets.has(asset) || directAssets.has(asset)) keep.add(asset);
  for (const asset of assets)
    if (MAP_WORKER.test(asset.fileName)) keep.add(asset.fileName);
  for (const file of keep) if (THREE_WORKER.test(file)) keep.delete(file);
  return keep;
}

export function filterPrecacheManifest<T extends { url: string }>(
  manifest: readonly T[],
  keep: ReadonlySet<string>,
): T[] {
  return manifest.filter((entry) => {
    const path = entry.url.replace(/^\/+/, "").split("?")[0]!;
    if (
      /^(?:auth|api|offices|office-invites|media|maintainer|matchmake)(?:\/|$)/.test(
        path,
      )
    )
      return false;
    return path.startsWith("assets/") ? keep.has(path) : true;
  });
}
