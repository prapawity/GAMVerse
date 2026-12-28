import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout } from "@gammyverse/shared";
import { OfficePictures, type OfficePicture } from "./officePicture";

const layout: RoomLayout = { version: 1, ground: { look: "grass" }, props: [], zones: [], walls: [], doors: [] };
const art = (url: string) => ({ url, widthM: 250, depthM: 230 });
function open() {
  const released: string[] = [], jobs: { finish(picture: OfficePicture | null): void; paused: boolean; cancelled: boolean }[] = [];
  const office = new OfficePictures((_layout, finish) => {
    const job = { finish, paused: false, cancelled: false };
    jobs.push(job);
    return { pause(value) { job.paused = value; }, cancel() { job.cancelled = true; } };
  }, url => released.push(url));
  office.show(layout);
  return { office, released, jobs };
}

test("both maps share one paint, including while walking, turning and reopening the map", () => {
  const { office, jobs } = open();
  let mini: OfficePicture | null = null, whole: OfficePicture | null = null;
  office.subscribe(() => { mini = office.read(); });
  const close = office.subscribe(() => { whole = office.read(); });
  assert.equal(office.read(), null);
  const picture = art("first");
  jobs[0]!.finish(picture);
  assert.equal(mini, picture);
  assert.equal(whole, picture);
  close();
  for (let frame = 0; frame < 120; frame++) office.show(layout);
  office.subscribe(() => {});
  assert.equal(office.read(), picture);
  assert.equal(jobs.length, 1);
});

test("a prop edit keeps the previous picture until its replacement arrives, even across superseded edits", () => {
  const { office, jobs, released } = open();
  office.subscribe(() => {});
  jobs[0]!.finish(art("old"));
  const edit = { ...layout, props: [{ id: "chair", asset: "vx-chair-compact-wood-oak", x: 1, z: 1, width: 1, depth: 1, rotation: 0, collision: true }] };
  office.show(edit);
  office.show(edit);
  assert.equal(jobs.length, 2);
  assert.deepEqual(released, []);
  assert.equal(office.read()?.url, "old");
  office.show({ ...edit, dimensions: { width: 80, depth: 90 } });
  assert.ok(jobs[1]!.cancelled);
  jobs[1]!.finish(art("late"));
  assert.equal(office.read()?.url, "old");
  jobs[2]!.finish(art("ready"));
  assert.equal(office.read()?.url, "ready");
  assert.deepEqual(released, ["late", "old"]);
  office.dispose();
  assert.deepEqual(released, ["late", "old", "ready"]);
  assert.equal(office.read(), null);
});

test("text-only, absent and failed layouts use the shapes and do not keep retrying on a render", () => {
  const { office, jobs, released } = open();
  office.show({ ...layout, ground: undefined });
  office.subscribe(() => {});
  assert.equal(jobs.length, 0);
  office.show(layout);
  jobs[0]!.finish(art("first"));
  const next = { ...layout, ground: { look: "water" as const } };
  office.show(next);
  jobs[1]!.finish(null);
  office.show(next);
  assert.equal(office.read(), null);
  assert.deepEqual(released, ["first"]);
  assert.equal(jobs.length, 2);
  office.show(null);
  assert.equal(office.read(), null);
});

test("no work before a visible map asks, pause when hidden, cancel on office close", () => {
  const { office, jobs, released } = open();
  office.setHidden(true);
  const hide = office.subscribe(() => {});
  assert.equal(jobs.length, 0);
  office.setHidden(false);
  assert.equal(jobs.length, 1);
  office.setHidden(true);
  assert.ok(jobs[0]!.paused);
  office.setHidden(false);
  assert.ok(!jobs[0]!.paused);
  hide();
  assert.ok(jobs[0]!.paused);
  office.subscribe(() => {});
  assert.ok(!jobs[0]!.paused);
  office.dispose();
  assert.ok(jobs[0]!.cancelled);
  jobs[0]!.finish(art("cancelled"));
  assert.deepEqual(released, ["cancelled"]);
  assert.equal(office.read(), null);
});

test("undo does not let an old completion for the same snapshot publish over a new job", () => {
  const { office, jobs, released } = open();
  office.subscribe(() => {});
  office.show({ ...layout, props: [] });
  office.show(layout);
  jobs[0]!.finish(art("late"));
  assert.equal(office.read(), null);
  jobs[2]!.finish(art("undo"));
  assert.equal(office.read()?.url, "undo");
  assert.deepEqual(released, ["late"]);
});
