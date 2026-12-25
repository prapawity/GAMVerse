import assert from "node:assert/strict";
import test from "node:test";
import { contrastRgb, FLOOR_LOOKS, hexRgb, mixRgb } from "@gammyverse/shared";
import { VOICE_RING } from "../proximityDome";
import { NAME_TAG, PERSON_TAG } from "../people/personTag";
import { drawMap2dDestination, drawMap2dDynamic, drawMap2dInteraction } from "./map2dDynamicLayer";
import { MARKER } from "./map2dMarkers";
import { drawMap2dSelectedProps } from "./map2dPropEditing";
import { drawMap2dProximityDomes } from "./map2dProximityDome";
import { noteLines } from "./map2dPaper";

const view = { center: { x: 0, z: 0 }, pxPerM: 48, widthPx: 800, heightPx: 600, dpr: 1 };
const FLOORS = Object.entries(FLOOR_LOOKS).map(([id, { colour }]) => [id, hexRgb(colour)] as const);
/** A shape needs this contrast to be seen (WCAG). */
const VISIBLE = 3;

type Stroke = { colour: string; width: number; dash: number[]; offset: number };
function recorder() {
  const state = { strokeStyle: "", fillStyle: "", lineWidth: 1, lineDashOffset: 0, font: "" }, strokes: Stroke[] = [], words: { text: string; ink: string; font: string; y: number }[] = [], papers: { colour: string; box: number[] }[] = [];
  let dash: number[] = [], box: number[] = [];
  const ctx = new Proxy(state as unknown as CanvasRenderingContext2D, {
    get: (target, key: string) => key in target ? Reflect.get(target, key) : (...args: never[]) => {
      if (key === "setLineDash") dash = args[0]!;
      if (key === "roundRect") box = args;
      if (key === "stroke") strokes.push({ colour: state.strokeStyle, width: state.lineWidth, dash, offset: state.lineDashOffset });
      if (key === "fill") papers.push({ colour: state.fillStyle, box });
      if (key === "fillText") words.push({ text: args[0]!, ink: state.fillStyle, font: state.font, y: args[2]! });
      return key === "measureText" ? { width: String(args[0]).length * 8 } : undefined;
    },
    set: (target, key, value) => Reflect.set(target, key, value),
  });
  return { ctx, strokes, words, papers };
}
const prop = { id: "board", asset: "vx-desk-dual-birch", x: 0.5, z: 0, width: 1.6, depth: 0.8, rotation: 0, collision: true, interaction: { kind: "note", title: "Plan", text: "Plan" } } as never;
const alice = { x: 0, z: 0, rotation: 0, username: "alice", displayName: "Alice" };

test("every ring, frame and cross on the map stands out from every floor", () => {
  const drawings: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
    destination: (ctx) => drawMap2dDestination(ctx, view, { x: 1, z: 1 }),
    interaction: (ctx) => drawMap2dInteraction(ctx, view, [prop], { x: 0, z: 0.6, rotation: 0 } as never),
    selection: (ctx) => drawMap2dSelectedProps(ctx, view, [prop], ["board"]),
    speaking: (ctx) => drawMap2dDynamic(ctx, view, new Map([["alice", alice]]), "alice", new Set(["alice"]), [], 0, undefined, "simplified"),
  };
  for (const [name, draw] of Object.entries(drawings)) {
    const { ctx, strokes } = recorder();
    draw(ctx);
    const lines = strokes.filter((line) => line.colour !== NAME_TAG.frame && !(line.colour === PERSON_TAG.own.frame && line.width === NAME_TAG.frameWidthPx));
    assert.equal(lines.length, 2, `${name}: a dark and a light line`);
    assert.ok(lines[0]!.width >= lines[1]!.width + 2, `${name}: the dark one is seen on both sides of the light one`);
    for (const [floor, colour] of FLOORS) assert.ok(lines.some((line) => contrastRgb(hexRgb(line.colour), colour) >= VISIBLE), `${name} on ${floor}`);
  }
});

test("the ring of the own voice is seen on every floor, each dash with a dark border all around", () => {
  const { ctx, strokes } = recorder();
  drawMap2dProximityDomes(ctx, view, [{ key: "own", own: true, shape: { x: 0, z: 0, radius: 4 } }]);
  const [dark, light] = strokes as [Stroke, Stroke], rim = (dark.width - light.width) / 2;
  assert.ok(strokes.length === 2 && rim > 0);
  assert.deepEqual(dark.dash, [light.dash[0]! + rim * 2, light.dash[1]! - rim * 2]);
  assert.equal(dark.offset - light.offset, rim, "it begins as much earlier as it ends later");
  for (const [floor, colour] of FLOORS) assert.ok(strokes.some((line) => contrastRgb(mixRgb(colour, hexRgb(line.colour), VOICE_RING.ownOpacity), colour) >= VISIBLE), floor);
});

test("what somebody says and what a thing offers stands in large dark letters on paper", () => {
  const { ctx, words, papers } = recorder(), say = (text: string, expiresAtMs = 100) => ({ sessionId: "alice", text, expiresAtMs });
  drawMap2dDynamic(ctx, view, new Map([["alice", alice]]), "alice", new Set(), [say("Coffee"), say("gone", 5), say("at three?")], 10, undefined, "simplified");
  drawMap2dInteraction(ctx, view, [prop], { x: 0, z: 0.6, rotation: 0 } as never);
  assert.deepEqual(words.map((word) => word.text), ["✓", "You", "Coffee at three?", "X · Open"], "one note per person");
  for (const word of words.slice(1)) assert.ok(word.ink === (word.text === "You" ? PERSON_TAG.own.ink : NAME_TAG.ink) && word.font.includes(`${NAME_TAG.fontPx}px`), word.text);
  const [name, note] = papers.slice(-3).map(({ box }) => box) as [number[], number[]];
  assert.ok(note[1]! + note[3]! < name[1]!, "the note is above the name");
  assert.ok(contrastRgb(hexRgb(NAME_TAG.ink), hexRgb(NAME_TAG.paper)) >= 7);
});

test("words stand still while time passes", () => {
  const at = (nowMs: number) => { const { ctx, words } = recorder(); drawMap2dDynamic(ctx, view, new Map([["alice", alice]]), "alice", new Set(), [{ sessionId: "alice", text: "Hello", expiresAtMs: 9999 }], nowMs, undefined, "simplified"); return words; };
  assert.deepEqual(at(0), at(900));
});

test("a long text is broken between words into at most three lines, also without spaces", () => {
  const measure = (text: string) => text.length * 8;
  assert.deepEqual(noteLines("Lunch?", 160, measure), ["Lunch?"]);
  assert.deepEqual(noteLines("The meeting moves to the large room", 160, measure), ["The meeting moves to", "the large room"]);
  const thai = "วันนี้ไปกินข้าวด้วยกันไหมตอนเที่ยงที่ร้านใหม่", lines = noteLines(thai, 160, measure);
  assert.ok(lines.length > 1 && lines.join("") === thai, lines.join(" | "));
  const long = noteLines("word ".repeat(100), 160, measure);
  assert.ok(long.length === 3 && long[2]!.endsWith("…") && long.every((line) => measure(line) <= 160));
  assert.deepEqual(noteLines("  ", 160, measure), []);
});
