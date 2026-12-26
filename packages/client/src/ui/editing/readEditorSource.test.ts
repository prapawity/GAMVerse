import assert from "node:assert/strict";
import test from "node:test";
import { readEditorMap, readEditorProps } from "./readEditorSource.js";
const layout = { version: 1, zones: [], walls: [], doors: [], props: [] };

test("map and furniture from different layouts are never combined into one editable draft", () => {
  assert.throws(() => readEditorMap({ config: { layout, layoutKind: "village" }, configVersion: 7 }, { props: [], configVersion: 8, layoutKind: "original" }));
  assert.throws(() => readEditorMap({ config: { layout }, configVersion: 7 }, { props: [], configVersion: 8, layoutKind: "village" }));
  const source = readEditorMap({ config: { layout, layoutKind: "village" }, configVersion: 7 }, { props: [], configVersion: 8, layoutKind: "village" });
  assert.deepEqual([source.layoutKind, source.version, source.propsVersion], ["village", 7, 8]);
});

test("legacy reads belong only to the original; invalid markers do not silently become original", () => {
  assert.equal(readEditorMap({ config: { layout }, configVersion: 1 }, { props: [] }).layoutKind, "original");
  assert.throws(() => readEditorProps({ props: [], layoutKind: null }));
  assert.throws(() => readEditorMap({ config: { layout, layoutKind: "invalid" } }, { props: [] }));
});

test("both editor GET requests use the existing request timeout, including a hung response body", async () => {
  const { loadEditorMap } = await import("./readEditorSource.js");
  for (const stuckPath of ["/map", "/props"]) {
    const calls: string[] = [], aborted: string[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      const path = String(input); calls.push(path);
      if (path.endsWith(stuckPath)) {
        return new Response(new ReadableStream({ start(controller) {
          init?.signal?.addEventListener("abort", () => { aborted.push(path); controller.error(init.signal?.reason); }, { once: true });
        } }));
      }
      return Response.json(path.endsWith("/map") ? { config: { layout }, configVersion: 1 } : { props: [], configVersion: 1 });
    };
    await assert.rejects(loadEditorMap("/api", "office", { fetcher, limitMs: 5 }));
    assert.equal(calls.length, 2);
    assert.equal(aborted.length, 1);
    assert.ok(aborted[0]?.endsWith(stuckPath));
  }
});
