import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { ART_VOXELS_PER_M, KENNEY_CHARACTER_IDS } from "@gammyverse/shared";
import { AVATAR_SCREEN_HEIGHT_M, avatarMarkerScale } from "./avatarSpriteGeometry";
import { map2dHeadRadiusPx } from "./avatarPortraitGeometry";
import { MAP2D_MAX_SCALE_PX_PER_M, MAP2D_MIN_SCALE_PX_PER_M } from "./constants";
import { drawArt } from "./artSprites";
import { drawMap2dAvatar, type RestingPlace } from "./map2dAvatarDrawing";
import type { Map2dRenderedPlayer } from "./map2dAvatarVisual";
import { drawMap2dDynamic } from "./map2dDynamicLayer";
import { beginMap2dSpriteFrame, endMap2dSpriteFrame } from "./spriteCanvas";

const projection = { center: { x: 0, z: 0 }, pxPerM: 12, widthPx: 800, heightPx: 600, dpr: 1 };

/** A stand-in for the browser's canvas that keeps the painted pixels. */
type FakeCanvas = { width: number; height: number; data: Uint8ClampedArray | null; getContext(): unknown };
const realDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
beforeEach(() => {
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: (): FakeCanvas => {
    const canvas: FakeCanvas = { width: 0, height: 0, data: null, getContext: () => ({
      createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      putImageData: (image: { data: Uint8ClampedArray }) => { canvas.data = image.data; },
      clearRect() {}, drawImage() {}, fillRect() {},
    }) };
    return canvas;
  } } });
});
afterEach(() => { endMap2dSpriteFrame(); if (realDocument) Object.defineProperty(globalThis, "document", realDocument); else Reflect.deleteProperty(globalThis, "document"); });

function drawingContext() {
  const calls: { method: string; args: unknown[] }[] = [];
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, method: string) => (...args: unknown[]) => {
      calls.push({ method, args });
      return method === "measureText" ? { width: String(args[0]).length * 7 } : undefined;
    },
    set: () => true,
  });
  return { ctx, calls };
}
function player(changes: Partial<Map2dRenderedPlayer> = {}): Map2dRenderedPlayer {
  return { x: 0, z: 0, rotation: 0, displayName: "Alice", username: "alice", characterId: "character-pm-jimmy", visual: { motion: "idle", stridePhaseRad: 0 }, ...changes };
}
type Painted = { canvas: FakeCanvas; x: number; y: number; w: number; h: number };
/** The pictures drawn for somebody, shadow first. */
function pictures(who: Map2dRenderedPlayer, { pxPerM = 12, dpr = 1, resting, nowMs }: { pxPerM?: number; dpr?: number; resting?: RestingPlace; nowMs?: number } = {}): Painted[] {
  const { ctx, calls } = drawingContext();
  drawMap2dAvatar(ctx, { ...projection, pxPerM, dpr }, who, undefined, resting, nowMs);
  return calls.filter((call) => call.method === "drawImage").map(({ args }) => ({ canvas: args[0] as FakeCanvas, x: Number(args[1]), y: Number(args[2]), w: Number(args[3]), h: Number(args[4]) }));
}
const body = (who: Map2dRenderedPlayer, options?: Parameters<typeof pictures>[1]) => pictures(who, options).at(-1)!;

test("every ready-made character has a picture of its own, however many different ones are in the room", () => {
  const seen = new Set(KENNEY_CHARACTER_IDS.map((characterId) => {
    const drawn = pictures(player({ characterId }));
    assert.equal(drawn.length, 2, `${characterId}: a shadow and a body`);
    return Buffer.from(drawn[1]!.canvas.data!).toString("base64");
  }));
  assert.ok(seen.size > KENNEY_CHARACTER_IDS.length * 0.95, `${seen.size} different pictures`);
});

test("walking, turning, sitting and a raised hand each change the picture", () => {
  const walk = (quarter: number) => player({ visual: { motion: "walking", stridePhaseRad: quarter * Math.PI / 2 } });
  const drawn = [player(), walk(1), walk(3), player({ rotation: Math.PI / 2 }), player({ rotation: Math.PI }), player({ rotation: -Math.PI / 2 }),
    player({ visual: { motion: "seated", stridePhaseRad: 0 } }), player({ handRaised: true })].map((who) => body(who).canvas);
  assert.equal(new Set(drawn).size, drawn.length);
  assert.equal(body(walk(1)).canvas, drawn[1], "a picture is painted once and used again");
});

test("the thing in the hand is part of the picture, and each has a picture of its own", () => {
  const empty = body(player()).canvas, coffee = body(player({ thing: "coffee" })).canvas;
  assert.notEqual(coffee, empty);
  assert.notDeepEqual(coffee.data, empty.data);
  assert.equal(body(player({ thing: "coffee" })).canvas, coffee, "it is painted once");
  assert.notDeepEqual(body(player({ thing: "umbrella-open" })).canvas.data, coffee.data);
  assert.notDeepEqual(body(player({ thing: "coffee", gesture: { id: "drink", elapsedS: 1.4 } })).canvas.data, coffee.data);
  assert.equal(body(player({ thing: "no-such-thing" })).canvas, empty);
});

test("dancing and breathing follow the clock, and stand still without one", () => {
  const dancing = (danceElapsedS: number) => body(player({ visual: { motion: "idle", stridePhaseRad: 0, danceElapsedS } })).canvas;
  assert.notEqual(dancing(0), dancing(0.4));
  assert.equal(body(player(), { nowMs: undefined }).canvas, body(player()).canvas);
  beginMap2dSpriteFrame();
  body(player(), { nowMs: 500 });
  assert.equal(endMap2dSpriteFrame().moving, true, "somebody who breathes keeps the map drawing");
  beginMap2dSpriteFrame();
  body(player());
  assert.equal(endMap2dSpriteFrame().moving, false);
  beginMap2dSpriteFrame();
  body(player({ gesture: { id: "wave", elapsedS: 0.5 } }));
  assert.equal(endMap2dSpriteFrame().moving, true, "a gesture moves even where idle movement is off");
  beginMap2dSpriteFrame();
  body(player({ gesture: { id: "wave", elapsedS: 9 } }));
  assert.equal(endMap2dSpriteFrame().moving, false, "it is over");
});

test("people on a seat or in bed throw no shadow on the floor", () => {
  assert.equal(pictures(player({ visual: { motion: "seated", stridePhaseRad: 0 } })).length, 1);
  assert.equal(pictures(player(), { resting: "bed" }).length, 1);
});

test("somebody at a computer types, somebody on another chair only sits", () => {
  const seated = player({ visual: { motion: "seated", stridePhaseRad: 0 } });
  assert.notEqual(body(seated, { resting: "computer" }).canvas, body(seated).canvas);
});

test("people keep their size in the world and their feet on their place at every zoom and pixel ratio", () => {
  for (const pxPerM of [MAP2D_MIN_SCALE_PX_PER_M, 12, MAP2D_MAX_SCALE_PX_PER_M]) {
    const drawn = body(player({ x: 2, z: 3 }), { pxPerM }), scale = pxPerM / ART_VOXELS_PER_M;
    assert.ok(Math.abs(drawn.w - drawn.canvas.width * scale) <= 0.5 && Math.abs(drawn.h - drawn.canvas.height * scale) <= 0.5);
    const feet = { x: 400 + 2 * pxPerM, y: 300 + 3 * pxPerM };
    assert.ok(drawn.x < feet.x && drawn.x + drawn.w > feet.x, "the person stands over the point");
    const { width, height, data } = drawn.canvas, lastRow = Array.from({ length: height }, (_, row) => data!.slice(row * width * 4, (row + 1) * width * 4).some(Boolean)).lastIndexOf(true);
    assert.ok(Math.abs(drawn.y + (lastRow + 1) * scale - feet.y) <= 5 * scale + 1, "the feet are on the point");
    for (const dpr of [1.25, 1.5, 2]) {
      const fine = body(player({ x: 2, z: 3 }), { pxPerM, dpr });
      for (const side of ["x", "y", "w", "h"] as const) {
        assert.ok(Math.abs(fine[side] - drawn[side]) <= 1, `${side} at ${pxPerM} px/m and ratio ${dpr}`);
        assert.ok(Math.abs(fine[side] * dpr - Math.round(fine[side] * dpr)) < 1e-6, "every edge lies on a pixel of the screen");
      }
    }
  }
});

/** A frame that has no time left to paint people. */
function inBusyFrame(run: () => void): void {
  const realNow = performance.now;
  let clock = 0;
  performance.now = () => (clock += 1000);
  try { beginMap2dSpriteFrame(); pictures(player({ characterId: `busy-${Math.random()}` })); run(); } finally { performance.now = realNow; endMap2dSpriteFrame(); }
}

test("while a new picture waits for its turn the last one stands in, if need be one that looks the other way", () => {
  const characterId = "character-female-c", standing = body(player({ characterId })).canvas, sitting = player({ characterId, visual: { motion: "seated", stridePhaseRad: 0 } });
  inBusyFrame(() => {
    assert.equal(body(sitting).canvas, standing);
    assert.equal(body(player({ characterId, rotation: Math.PI })).canvas, standing);
    assert.equal(endMap2dSpriteFrame().pending, true, "the map is drawn again until everybody is painted");
  });
  assert.notEqual(body(sitting).canvas, standing);
});

test("somebody without any picture yet is a plain figure, never an empty place", () => {
  const stranger = player({ characterId: "never-seen" });
  inBusyFrame(() => {
    const { ctx, calls } = drawingContext();
    drawMap2dAvatar(ctx, projection, stranger);
    assert.deepEqual(calls.map((call) => call.method), ["beginPath", "ellipse", "arc", "fill"]);
  });
  assert.equal(pictures(stranger).length, 2);
});

test("furniture that waits to be painted takes no time from people", () => {
  const realNow = performance.now;
  let clock = 0;
  performance.now = () => (clock += 1000);
  try {
    beginMap2dSpriteFrame();
    const { ctx } = drawingContext(), place = { rotationRad: 0, x: 0, y: 0, pxPerM: 32, dpr: 1 };
    assert.equal(drawArt(ctx, "vx-desk-dual-birch", place), true);
    assert.equal(drawArt(ctx, "vx-desk-dual-cherry", place), false, "no time left for things");
    assert.equal(pictures(player({ characterId: "never-seen-either" })).length, 2);
  } finally { performance.now = realNow; }
});

test("an uploaded model shows its own atlas, and a ready-made person until that is loaded", () => {
  const atlas = { width: 2688, height: 1920 } as HTMLCanvasElement, who = player({ characterId: "custom-7" });
  const asked: Array<string | undefined> = [], draw = (image: HTMLCanvasElement | null) => {
    const { ctx, calls } = drawingContext();
    drawMap2dAvatar(ctx, projection, who, { get: (id: string | undefined) => { asked.push(id); return image; } });
    return calls.filter((call) => call.method === "drawImage").length;
  };
  assert.equal(draw(null), 2, "stand-in with a shadow");
  assert.equal(draw(atlas), 1);
  assert.deepEqual(asked, ["custom-7", "custom-7"]);
  assert.equal(body(player({ characterId: "custom-8" })).canvas, body(who).canvas, "all models that are still loading share one stand-in");
  let others = 0;
  drawMap2dAvatar(drawingContext().ctx, projection, player(), { get: () => { others += 1; return null; } });
  assert.equal(others, 0, "ready-made characters never use the few atlases");
});

test("in a crowd everybody keeps a name or at least the sign of what they do", () => {
  const crowd = new Map(Array.from({ length: 12 }, (_, i) => [`p${i}`, player({ username: `p${i}`, displayName: `Person ${i}`, status: "lunch" })] as const));
  for (const presentation of ["simplified", "immersive"] as const) {
    const drawing = drawingContext();
    drawMap2dDynamic(drawing.ctx, projection, new Map([...crowd, ["alice", player()]]), "alice", new Set(), [], 0, undefined, presentation);
    const text = drawing.calls.filter((call) => call.method === "fillText").map((call) => call.args[0]);
    assert.ok(text.includes("You"), "the own name always has a place");
    assert.ok(text.filter((word) => String(word).startsWith("Person")).length < crowd.size, "not all names fit");
    assert.equal(text.filter((word) => word === "♨").length, crowd.size, "the status is never lost");
    const lastPerson = drawing.calls.map((call) => call.method).lastIndexOf("drawImage"), own = drawing.calls.findIndex((call) => call.method === "fillText" && call.args[0] === "You");
    assert.ok(own > lastPerson, "names are drawn over all people");
  }
});

test("speaking rings and raised hands are drawn over everybody", () => {
  const drawing = drawingContext(), bob = player({ username: "bob", displayName: "Bob", handRaised: true }), radiusPx = map2dHeadRadiusPx(projection.pxPerM);
  drawMap2dDynamic(drawing.ctx, projection, new Map([["bob", bob], ["alice", player()]]), "alice", new Set(["bob"]), [], 0);
  const lastPerson = drawing.calls.map((call) => call.method).lastIndexOf("drawImage");
  const cues = drawing.calls.flatMap((call, index) => (call.method === "arc" && Number(call.args[2]) > radiusPx) || (call.method === "fillText" && call.args[0] === "✋") ? [index] : []);
  assert.ok(lastPerson >= 0 && cues.length >= 2);
  assert.ok(cues.every((index) => index > lastPerson));
});

test("names clear the head at both zoom limits", () => {
  for (const pxPerM of [MAP2D_MIN_SCALE_PX_PER_M, MAP2D_MAX_SCALE_PX_PER_M]) {
    const drawing = drawingContext();
    drawMap2dDynamic(drawing.ctx, { ...projection, pxPerM }, new Map([["alice", player()]]), "alice", new Set(["alice"]), [], 0);
    const radiusPx = map2dHeadRadiusPx(pxPerM), rings = drawing.calls.filter((call) => call.method === "arc" && call.args[0] === 400 && Number(call.args[2]) > radiusPx);
    assert.deepEqual(rings.map((call) => call.args[2]), [radiusPx + 8 * avatarMarkerScale(pxPerM)]);
    const label = drawing.calls.filter((call) => call.method === "roundRect").at(-1)!;
    assert.ok(Number(label.args[1]) + Number(label.args[3]) <= 300 - AVATAR_SCREEN_HEIGHT_M * pxPerM, "the name stays above the head");
  }
});

test("covered occupants lose only their individual names; open and local names and indicators stay", () => {
  const players = new Map([["alice", player()], ["bob", player({ x: 10, username: "bob", displayName: "Bob", handRaised: true })]]);
  for (const presentation of ["simplified", "immersive"] as const) {
    const draw = (hiddenNameIds: ReadonlySet<string>) => {
      const drawing = drawingContext();
      drawMap2dDynamic(drawing.ctx, projection, players, "alice", new Set(["bob"]), [{ sessionId: "bob", text: "Hello", expiresAtMs: 100 }], 0, undefined, presentation, [], hiddenNameIds);
      return drawing.calls;
    };
    const open = draw(new Set()), covered = draw(new Set(["bob"])), text = covered.filter((call) => call.method === "fillText").map((call) => call.args[0]);
    assert.ok(text.includes("You") && text.includes("✋") && text.includes("Hello"));
    assert.equal(text.includes("Bob"), false);
    assert.deepEqual(covered.filter((call) => call.method === "arc"), open.filter((call) => call.method === "arc"), "indicators stay");
    assert.ok(open.some((call) => call.method === "fillText" && call.args[0] === "Bob"), "the name returns when the room opens");
  }
});

test("only somebody who talks has a ring", () => {
  const rings = (speaking: ReadonlySet<string>) => { const { ctx, calls } = drawingContext(); drawMap2dDynamic(ctx, projection, new Map([["alice", player()]]), "alice", speaking, [], 0); return calls.filter((call) => call.method === "arc" && Number(call.args[2]) > map2dHeadRadiusPx(projection.pxPerM)).length; };
  assert.equal(rings(new Set()), 0);
  assert.equal(rings(new Set(["alice"])), 1);
});

test("everybody on the screen is shown at every zoom, and nobody outside of it is painted or keeps the map drawing", () => {
  const at = (x: number, z: number) => [`${x},${z}`, player({ x, z, username: `${x},${z}`, displayName: `At ${x},${z}` })] as const;
  const shown = (presentation: "simplified" | "immersive", center: { x: number; z: number }, people: Map<string, Map2dRenderedPlayer>) => {
    const drawing = drawingContext();
    beginMap2dSpriteFrame();
    drawMap2dDynamic(drawing.ctx, { center, pxPerM: 8, widthPx: 1920, heightPx: 1080, dpr: 1 }, people, "own", new Set(), [], 500, undefined, presentation, [], new Set(), [], undefined, undefined, undefined, true);
    const names = drawing.calls.filter((call) => call.method === "fillText").map((call) => String(call.args[0])).filter((text) => text !== "✓");
    return { names, moving: endMap2dSpriteFrame().moving };
  };
  const far = [at(0, 0), at(62, 0), at(-118, 0), at(0, 67.6), at(-100, -60)];
  for (const presentation of ["simplified", "immersive"] as const)
    assert.deepEqual(shown(presentation, { x: 0, z: 0 }, new Map(far)).names.sort(), far.map(([id]) => `At ${id}`).sort(), presentation);
  assert.deepEqual(shown("immersive", { x: 500, z: 0 }, new Map(far)), { names: [], moving: false });
  assert.deepEqual(shown("immersive", { x: 500, z: 0 }, new Map([...far, ["own", player()]])).names, [], "a name outside of the screen has no place");
});

test("reduced-motion gesture pictures do not request animation repainting", () => {
  beginMap2dSpriteFrame();
  body(player({ gesture: { id: "wave", elapsedS: 0.5 }, gestureStill: true }));
  assert.equal(endMap2dSpriteFrame().moving, false);
});

test("original hero signatures have nine distinct timed silhouettes and leave idle avatars untouched", async () => {
  const { originalSignatureEffect, drawOriginalSignatureEffect } = await import("./originalSignatureEffect");
  const themes = ["cinder", "zephyr", "vesper", "umbra", "prism", "rill", "forge", "pulse", "aerie"];
  const shapes = new Set<string>();
  for (const theme of themes) {
    const id = "character-original-" + theme + "-01";
    const effect = originalSignatureEffect(id, 1.2)!;
    assert.equal(effect.points.length, 25);
    assert.equal(effect.sparks.length, 5);
    assert.ok(effect.points.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)));
    shapes.add(JSON.stringify(effect.points));
    assert.ok(Math.abs(originalSignatureEffect(id, 4.2)!.points[0]!.x - effect.points[0]!.x) < 1e-12);
    for (const elapsed of [undefined, 0, 0.5, 2.9, -1, NaN]) assert.equal(originalSignatureEffect(id, elapsed), undefined);
  }
  assert.equal(shapes.size, 9);
  assert.equal(originalSignatureEffect("custom-one", 1.2), undefined);
  const { ctx, calls } = drawingContext();
  assert.equal(drawOriginalSignatureEffect(ctx, "character-original-rill-01", 1.2, 20, 30, 12), true);
  assert.equal(calls.filter(call => call.method === "fillRect").length, 5);
  assert.equal(calls.filter(call => call.method === "lineTo").length, 24);
  const before = calls.length;
  assert.equal(drawOriginalSignatureEffect(ctx, "character-original-rill-01", undefined, 20, 30, 12), false);
  assert.equal(calls.length, before);
});

test("an original hero paints its signature only while dancing", () => {
  const idle = drawingContext();
  drawMap2dAvatar(idle.ctx, projection, player({ characterId: "character-original-cinder-01" }));
  assert.equal(idle.calls.filter(call => call.method === "stroke").length, 0);
  const dancing = drawingContext();
  drawMap2dAvatar(dancing.ctx, projection, player({ characterId: "character-original-cinder-01", visual: { motion: "idle", stridePhaseRad: 0, danceElapsedS: 1.2 } }));
  assert.equal(dancing.calls.filter(call => call.method === "stroke").length, 1);
  assert.equal(dancing.calls.filter(call => call.method === "fillRect").length, 5);
});

test("supplied Dance changes the actual body sprite, projects the effects and returns to neutral", () => {
  const characterId = "character-supplied-05-02";
  const actor = (danceElapsedS: number) => player({ characterId, rotation: Math.PI/2, visual: { motion: "idle", stridePhaseRad: 0, danceElapsedS } });
  const start = body(actor(0)).canvas;
  const gather = body(actor(0.75)).canvas;
  const send = body(actor(1.55)).canvas;
  assert.notDeepEqual(gather.data, start.data);
  assert.notDeepEqual(send.data, gather.data);
  assert.equal(body(actor(3)).canvas, start);
  const { ctx, calls } = drawingContext();
  drawMap2dAvatar(ctx, projection, actor(0.75));
  assert.ok(calls.filter(call => call.method === "fillRect").length > 30);
});
