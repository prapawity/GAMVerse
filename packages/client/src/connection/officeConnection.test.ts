import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { preProcessFile } from "typescript";

test("only the office SDK adapter imports the realtime SDK", () => {
  const root = new URL("../", import.meta.url);
  const imports = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && /\.[cm]?[jt]sx?$/.test(entry.name))
    .map(entry => join(entry.parentPath, entry.name))
    .filter(path => {
      const source = readFileSync(path, "utf8");
      if (!source.includes("@colyseus")) return false;
      return preProcessFile(source, true, true).importedFiles.some(file => /^@colyseus\/sdk(?:\/|$)/.test(file.fileName));
    });
  assert.deepEqual(imports, [fileURLToPath(new URL("../ui/connection/officeSdk.ts", import.meta.url))]);
});
