import assert from "node:assert/strict";
import test from "node:test";
import { canOfferSceneReload, SceneRequest, type SceneProgress, type SceneTarget } from "./sceneRequest";

const choice = { view: "3d", reason: "choice" } as const;
function setup() {
  const progress: SceneProgress[] = [],
    opened: SceneTarget[] = [];
  const loads: Array<ReturnType<typeof deferred>> = [];
  function deferred() {
    let ready!: (value: number) => void, fail!: () => void;
    const result = new Promise<number>((resolve, reject) => {
      ready = resolve;
      fail = reject;
    });
    return { ready, fail, result };
  }
  const request = new SceneRequest(
    () => {
      const load = deferred();
      loads.push(load);
      return load.result;
    },
    (status) => progress.push(status),
    (_, target) => opened.push(target),
  );
  return { request, loads, opened, progress };
}

test("the 2D map makes no scene request until needed, then the latest selection wins a shared download", async () => {
  const { request, loads, opened, progress } = setup();
  assert.equal(loads.length, 0);
  request.request(choice);
  const eyes = { ...choice, view: "eyes" } as const;
  request.request(eyes);
  assert.equal(loads.length, 1);
  assert.equal(progress.at(-1), "loading");
  assert.deepEqual(opened, []);
  loads[0]!.ready(1);
  await loads[0]!.result;
  assert.deepEqual(opened, [eyes]);
  assert.equal(progress.at(-1), null);
  request.request(choice);
  assert.deepEqual(opened, [eyes, choice]);
  assert.equal(loads.length, 1);
});

test("staying in 2D, closing the editor or leaving the office ignores late 3D results", async () => {
  for (const action of ["cancel", "detach"] as const) {
    const { request, loads, opened, progress } = setup();
    request.request({ ...choice, reason: "editor" });
    request[action]();
    const count = progress.length;
    loads[0]!.ready(1);
    await loads[0]!.result;
    assert.deepEqual(opened, []);
    assert.equal(progress.length, count);
    assert.equal(request.target, null);
  }
});

test("a failed scene import can be retried, a cancelled one does not announce an error", async () => {
  const { request, loads, opened, progress } = setup();
  request.request(choice);
  loads[0]!.fail();
  await loads[0]!.result.catch(() => {});
  assert.equal(progress.at(-1), "failed");
  request.retry();
  assert.equal(loads.length, 2);
  request.cancel();
  loads[1]!.fail();
  await loads[1]!.result.catch(() => {});
  assert.equal(progress.at(-1), null);
  request.request(choice);
  loads[2]!.ready(1);
  await loads[2]!.result;
  assert.deepEqual(opened, [choice]);
});

test("the editor waits for the 3D code before requesting a lock, and only a grant may change the view", async () => {
  const { request, loads, opened, progress } = setup();
  const proceed = request.prepareEditor();
  assert.equal(await request.prepareEditor(), false, "a second click cannot send a second request");
  loads[0]!.fail();
  await loads[0]!.result.catch(() => {});
  assert.equal(progress.at(-1), "failed");
  request.retry();
  loads[1]!.ready(1);
  assert.equal(await proceed, true);
  assert.deepEqual(opened, []);
  request.request({ view: "3d", reason: "editor" });
  assert.deepEqual(opened, [{ view: "3d", reason: "editor" }]);
});

test("cancelling, leaving or choosing a different view while the editor loads releases the waiting caller", async () => {
  for (const action of ["cancel", "detach", "request"] as const) {
    const { request, loads } = setup();
    const pending = request.prepareEditor();
    if (action === "request") request.request(choice);
    else request[action]();
    loads[0]!.ready(1);
    assert.equal(await pending, false);
  }
});

test("pressing Edit map again retries a failed import with exactly one caller able to request a lock", async () => {
  const { request, loads, opened } = setup();
  const first = request.prepareEditor();
  loads[0]!.fail();
  await loads[0]!.result.catch(() => {});
  assert.equal(await request.prepareEditor(), false);
  assert.equal(await request.prepareEditor(), false);
  assert.equal(loads.length, 2);
  loads[1]!.ready(1);
  assert.equal(await first, true);
  assert.deepEqual(opened, []);
});

test("only a second failed download offers a reload and choosing 2D clears it", async () => {
  const { request, loads } = setup();
  request.request(choice);
  loads[0]!.fail();
  await loads[0]!.result.catch(() => {});
  assert.equal(request.retryFailed, false);
  request.preload();
  assert.equal(loads.length, 1, "hover must not retry a failed explicit switch");
  request.retry();
  loads[1]!.fail();
  await loads[1]!.result.catch(() => {});
  assert.equal(request.retryFailed, true);
  request.cancel();
  assert.equal(request.retryFailed, false);
});

test("intent preloads share the download without changing 2D or showing loading UI", async () => {
  const { request, loads, opened, progress } = setup();
  request.preload();
  request.preload();
  assert.equal(loads.length, 1);
  assert.deepEqual(progress, []);
  loads[0]!.ready(1);
  await loads[0]!.result;
  assert.deepEqual(opened, []);
  assert.equal(request.ready, null, "preloading must not enable WebGL avatar snapshots in 2D");
  request.request(choice);
  assert.deepEqual(opened, [choice]);
  assert.equal(request.ready, 1);
  assert.equal(loads.length, 1);
});

test("preload errors stay silent and an explicit request can retry", async () => {
  const { request, loads, opened, progress } = setup();
  request.preload();
  loads[0]!.fail();
  await loads[0]!.result.catch(() => {});
  assert.deepEqual(progress, []);
  request.request(choice);
  assert.equal(loads.length, 2);
  loads[1]!.ready(1);
  await loads[1]!.result;
  assert.deepEqual(opened, [choice]);
});

test("a failed renderer or download never offers to reload during a local recording or an edit", () => {
  assert.equal(canOfferSceneReload({ recordingLocally: true }), false);
  assert.equal(canOfferSceneReload({ mapEditMode: true }), false);
  assert.equal(canOfferSceneReload({ buildMode: true }), false);
  assert.equal(canOfferSceneReload({ recordingLocally: false }), true);
});
