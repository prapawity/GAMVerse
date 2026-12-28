import assert from "node:assert/strict";
import test from "node:test";
import { Map2dRenderer, type Map2dFrame } from "./Map2dRenderer";
import { smoothAvatarPose } from "./avatarPoseSmoother";
import { groundHeight, type RoomLayout } from "@gammyverse/shared";
import { MAP2D_VERTICAL_LIFT_RATIO, worldToScreen, type Map2dProjection } from "./map2dProjection";
import { placeMap2dNameTags } from "./map2dNameTags";
import { personSettings } from "../../settings/browserSettings";

const FRAME_DELTA_S = 1 / 60;
const POSITION_TOLERANCE_M = 1e-9;
const SERVER_STEP_FRAMES = 3;
const CLICK_OFFSET_PX = 200;
const SCALE_PX_PER_M = 12;
const VIEWPORT_WIDTH_PX = 800;
const VIEWPORT_HEIGHT_PX = 600;
function harness() {
  const handlers = new Map<string, EventListener>();
  const canvas = {
    style: {}, width: 0, height: 0,
    addEventListener(type: string, handler: EventListener) { handlers.set(type, handler); },
    removeEventListener(type: string) { handlers.delete(type); },
    setAttribute() {}, getContext() { return null; }, focus() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0 }; },
  } as unknown as HTMLCanvasElement;
  let walkedX = Number.NaN;
  const zooms: number[] = [];
  const renderer = new Map2dRenderer(canvas, {
    pan() {}, zoom(pxPerM) { zooms.push(pxPerM); }, zoomOverview() {}, selectPlayer() {},
    walk(point) { walkedX = point.x; },
  });
  const frame: Map2dFrame & { following: boolean } = {
    visible: true, view: "2d", following: true, layout: null,
    widthM: 100, depthM: 100, configVersion: 0,
    projection: { center: { x: 0, z: 0 }, pxPerM: SCALE_PX_PER_M, widthPx: VIEWPORT_WIDTH_PX, heightPx: VIEWPORT_HEIGHT_PX, dpr: 1 },
    players: new Map(), localId: "local", speaking: new Set(), decorations: [], nowMs: 0, deltaS: FRAME_DELTA_S,
  };
  const clickCenterX = () => {
    const event = { pointerId: 1, button: 0, clientX: VIEWPORT_WIDTH_PX / 2 + CLICK_OFFSET_PX, clientY: VIEWPORT_HEIGHT_PX / 2 } as unknown as PointerEvent;
    handlers.get("pointerdown")?.(event);
    handlers.get("pointerup")?.(event);
    handlers.get("pointerdown")?.(event);
    handlers.get("pointerup")?.(event);
    return walkedX - CLICK_OFFSET_PX / SCALE_PX_PER_M;
  };
  return { renderer, frame, clickCenterX, canvas, zooms };
}
function withDocument(run: (value: ReturnType<typeof harness>) => void): void {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } as unknown as Document;
  const value = harness();
  try { run(value); } finally { value.renderer.dispose(); globalThis.document = previous; }
}
test("50ms server steps follow the smoothed local pose for every intervening render frame", () => {
  withDocument(({ renderer, frame, clickCenterX }) => {
    let pose = { x: 0, z: 0, rotation: 0 };
    frame.players = new Map([["local", { ...pose, username: "local", displayName: "Local" }]]);
    renderer.frame(frame);
    for (const rawX of [1, 2]) {
      for (let step = 0; step < SERVER_STEP_FRAMES; step += 1) {
        const target = { x: rawX, z: 0, rotation: 0 };
        frame.players = new Map([["local", { ...target, username: "local", displayName: "Local" }]]);
        frame.projection.center.x = rawX;
        pose = smoothAvatarPose(pose, target, FRAME_DELTA_S, true);
        renderer.frame(frame);
        assert.ok(Math.abs(clickCenterX() - pose.x) < POSITION_TOLERANCE_M, `frame ${step}: center follows smoothed pose`);
      }
    }
  });
});
test("detached pan and Locate center are preserved", () => {
  withDocument(({ renderer, frame, clickCenterX }) => {
    frame.following = false;
    frame.projection.center.x = 8;
    frame.players = new Map([["local", { x: 0, z: 0, rotation: 0, username: "local", displayName: "Local" }]]);
    renderer.frame(frame);
    assert.ok(Math.abs(clickCenterX() - 8) < POSITION_TOLERANCE_M);
  });
});
test("on a hill the followed person stays in the middle of the view, also while climbing, and the view stays there when following ends", () => {
  withDocument(({ renderer, frame }) => {
    const layout: RoomLayout = { version: 1, dimensions: { width: 100, depth: 100 }, ground: { look: "grass" }, floors: [{ id: "hill", x: 0, z: 0, width: 10, depth: 10, look: "grass", rise: 2 }, { id: "steps", x: 0, z: 6, width: 2, depth: 2, look: "slabs", rise: 2, steps: "north" }], props: [], zones: [], walls: [], doors: [] };
    const heightAt = groundHeight(layout), at = (z: number) => { frame.players = new Map([["local", { x: 0, z, rotation: 0, username: "local", displayName: "Local" }]]); return { ...renderer.frame({ ...frame, layout })! }; };
    assert.equal(at(8).z, 8, "on flat ground");
    let last = 8;
    for (let z = 7.9; z > 0; z -= 0.05) {
      const middle = at(z).z;
      assert.ok(middle <= last + 1e-9 && last - middle < 0.4, `it glides at ${z.toFixed(2)}: ${last} to ${middle}`);
      last = middle;
    }
    let rest = { x: 0, z: 0 };
    for (let i = 0; i < 120; i += 1) rest = at(0);
    assert.ok(Math.abs(rest.z + heightAt(0, 0) * MAP2D_VERTICAL_LIFT_RATIO) < 1e-6, `${rest.z}`);
    frame.following = false;
    for (let i = 0; i < 3; i += 1) { frame.projection.center = rest; assert.deepEqual(at(0), rest, "the caller hands the middle back, and it is not lifted again"); }
  });
});
test("map frame dirty detection does not serialize all players", () => {
  withDocument(({ renderer, frame }) => {
    const stringify = JSON.stringify;
    JSON.stringify = () => { throw new Error("per-frame serialization"); };
    try { assert.doesNotThrow(() => renderer.frame(frame)); }
    finally { JSON.stringify = stringify; }
  });
});

test("the real phone map fits talk partners 290 px apart and keeps my full name below camera faces", () => {
  withDocument(({ renderer, frame }) => {
    const free = { left: 0, top: 240, right: 390, bottom: 670 };
    Object.assign(frame, { freeBox: free, focusSessionIds: ["partner"] });
    frame.projection = { ...frame.projection, widthPx: 390, heightPx: 844, pxPerM: 96 };
    frame.players = new Map([
      ["local", { x: 0, z: 0, rotation: 0, username: "local", displayName: "Local" }],
      ["partner", { x: 290 / 96, z: 0, rotation: 0, username: "partner", displayName: "Partner" }],
    ]);
    renderer.frame(frame);
    const p = (renderer as unknown as { projection: Map2dProjection }).projection;
    const ctx = { save() {}, restore() {}, measureText: (text: string) => ({ width: text.length * 9 }) } as unknown as CanvasRenderingContext2D;
    for (const scale of [1, 1.5]) {
      const names = placeMap2dNameTags(ctx, p, frame.players, "local", new Set(), new Set(), [], scale);
      assert.equal(names.length, 2);
      for (const tag of names) {
        assert.ok(tag.leftPx >= free.left && tag.leftPx + tag.widthPx <= free.right, `${tag.sessionId} name fits horizontally`);
        assert.ok(tag.topPx >= free.top && tag.topPx + tag.heightPx <= free.bottom, `${tag.sessionId} name clears camera faces`);
      }
    }
    for (const person of frame.players.values()) {
      const feet = worldToScreen(p, person);
      assert.ok(feet.x - 50 * p.pxPerM / 96 >= free.left && feet.x + 50 * p.pxPerM / 96 <= free.right, "the real 100 px wide figure fits");
    }
    assert.equal(frame.projection.pxPerM, 96, "automatic fitting keeps the chosen zoom");
  });
});

test("when a talk cannot fit the real phone map keeps my figure and name first", () => {
  withDocument(({ renderer, frame }) => {
    const free = { left: 0, top: 300, right: 390, bottom: 600 };
    Object.assign(frame, { freeBox: free, focusSessionIds: ["partner"] });
    frame.projection = { ...frame.projection, widthPx: 390, heightPx: 844, pxPerM: 96 };
    frame.players = new Map([
      ["local", { x: 0, z: 0, rotation: 0, username: "local", displayName: "Local" }],
      ["partner", { x: 100, z: 100, rotation: 0, username: "partner", displayName: "Partner" }],
    ]);
    renderer.frame(frame);
    const p = (renderer as unknown as { projection: Map2dProjection }).projection;
    const feet = worldToScreen(p, frame.players.get("local")!);
    assert.ok(feet.y - 160 >= free.top, "my whole name clears the faces");
    assert.ok(feet.y + 30 <= free.bottom, "my feet stay above the media bar");
    assert.equal(p.pxPerM, 96, "a distant partner does not force an unreadable overview");
  });
});

test("the running renderer frames with 150 percent letters, stays steady, and restores the selected zoom after the talk", () => {
  const saved = personSettings.settings();
  personSettings.change({ letters: 150 });
  try {
    withDocument(({ renderer, frame, canvas, zooms }) => {
      const free = { left: 0, top: 240, right: 390, bottom: 670 };
      Object.assign(frame, { freeBox: free, focusSessionIds: ["partner"] });
      frame.projection = { ...frame.projection, widthPx: 390, heightPx: 844, pxPerM: 96 };
      frame.players = new Map([
        ["local", { x: 0, z: 0, rotation: 0, username: "local", displayName: "Local" }],
        ["partner", { x: 290 / 96, z: 0, rotation: 0, username: "partner", displayName: "Partner" }],
      ]);
      const ctx = { save() {}, restore() {}, font: "", measureText(this: { font: string }, text: string) { return { width: text.length * parseFloat(this.font.match(/([\d.]+)px/)?.[1] ?? "24") * 0.55 }; } } as unknown as CanvasRenderingContext2D;
      let first: unknown;
      for (let index = 0; index < 8; index += 1) {
        // Supply the real font measurement to framing, then skip raster painting in this unit harness.
        let asked = false;
        canvas.getContext = (() => { if (asked) return null; asked = true; return ctx; }) as typeof canvas.getContext;
        frame.nowMs = index * 100;
        renderer.frame(frame);
        const p = (renderer as unknown as { projection: Map2dProjection }).projection;
        const shown = { scale: p.pxPerM, x: p.center.x, z: p.center.z };
        if (index === 0) first = shown;
        else assert.deepEqual(shown, first, "fitting and zoom rest never oscillate");
        const tags = placeMap2dNameTags(ctx, p, frame.players, "local", new Set(), new Set(), [], 1.5);
        assert.equal(tags.length, 2);
        for (const tag of tags) {
          assert.equal(tag.heightPx, 34);
          assert.ok(tag.leftPx >= free.left && tag.leftPx + tag.widthPx <= free.right);
          assert.ok(tag.topPx >= free.top && tag.topPx + tag.heightPx <= free.bottom);
        }
      }
      assert.deepEqual(zooms, [], "automatic fitting never writes the manual zoom");
      Object.assign(frame, { focusSessionIds: [], freeBox: { left: 0, top: 0, right: 390, bottom: 844 } });
      canvas.getContext = (() => null) as typeof canvas.getContext;
      renderer.frame(frame);
      const p = (renderer as unknown as { projection: Map2dProjection }).projection;
      assert.equal(p.pxPerM, 96);
      assert.deepEqual(p.center, { x: 0, z: 0 });
    });
  } finally { personSettings.change(saved); }
});
