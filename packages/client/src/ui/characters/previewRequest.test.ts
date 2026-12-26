import assert from "node:assert/strict";
import test from "node:test";
import { PreviewRequest } from "./previewRequest";

test("the initial 2D picture and another 2D choice do not request a renderer", () => {
  let imports = 0;
  const preview = new PreviewRequest(async () => {
    imports++;
    return "renderer";
  });
  assert.equal(preview.read().view, "2d");
  preview.picture();
  assert.equal(imports, 0);
  assert.equal(preview.read().renderer, null);
});
test("only an explicit 3D choice requests its renderer and reports loading", async () => {
  let finish!: (renderer: string) => void,
    imports = 0;
  const preview = new PreviewRequest(() => {
    imports++;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  const opening = preview.open();
  assert.equal(imports, 1);
  assert.equal(preview.read().phase, "opening");
  finish("renderer");
  await opening;
  assert.equal(preview.read().phase, "loaded");
  assert.equal(preview.read().renderer, "renderer");
});
test("returning to 2D discards a late renderer and a late import failure", async () => {
  for (const failed of [false, true]) {
    let finish!: () => void;
    const preview = new PreviewRequest<string>(
      () =>
        new Promise((resolve, reject) => {
          finish = () =>
            failed ? reject(new Error("offline")) : resolve("old");
        }),
    );
    const opening = preview.open();
    preview.picture();
    finish();
    await opening;
    assert.equal(preview.read().view, "2d");
    assert.equal(preview.read().phase, "picture");
    assert.equal(preview.read().renderer, null);
  }
});
test("retry calls the importer again rather than retaining its rejected promise", async () => {
  let attempts = 0;
  const preview = new PreviewRequest(async () => {
    if (++attempts === 1) throw new Error("offline");
    return "renderer";
  });
  await preview.open();
  assert.equal(preview.read().phase, "error");
  const firstAttempt = preview.read().attempt;
  await preview.open();
  assert.equal(attempts, 2);
  assert.equal(preview.read().phase, "loaded");
  assert.ok(preview.read().attempt > firstAttempt);
});
test("the latest 3D attempt wins when older attempts settle later", async () => {
  const pending: ((value: string) => void)[] = [];
  const preview = new PreviewRequest<string>(
    () => new Promise((resolve) => pending.push(resolve)),
  );
  const first = preview.open(),
    second = preview.open();
  pending[1]!("new");
  await second;
  pending[0]!("old");
  await first;
  assert.equal(preview.read().renderer, "new");
});
