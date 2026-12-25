import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { ART_VOXELS_PER_M, KENNEY_CHARACTER_IDS } from "@gammyverse/shared";
import { AVATAR_SCREEN_HEIGHT_M, avatarMarkerScale } from "./avatarSpriteGeometry";
import { map2dHeadRadiusPx } from "./avatarPortraitGeometry";
import { MAP2D_MAX_SCALE_PX_PER_M, MAP2D_MIN_SCALE_PX_PER_M } from "./constants";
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
    assert.deepEqual(body(player({ x: 2, z: 3 }), { pxPerM, dpr: 2 }), drawn);
  }
});

test("while a new picture waits for its turn the last one stands in", () => {
  const characterId = "character-female-c", standing = body(player({ characterId })).canvas, realNow = performance.now;
  try {
    beginMap2dSpriteFrame();
    performance.now = () => realNow.call(performance) + 1000; // the time for this frame is used up
    const waiting = body(player({ characterId, visual: { motion: "seated", stridePhaseRad: 0 } })).canvas;
    assert.equal(waiting, standing);
    assert.equal(endMap2dSpriteFrame().pending, true, "the map is drawn again until everybody is painted");
  } finally { performance.now = realNow; }
  assert.notEqual(body(player({ characterId, visual: { motion: "seated", stridePhaseRad: 0 } })).canvas, standing);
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
