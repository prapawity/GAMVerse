import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { contrastRatio } from "../../../../../scripts/ui-review/measureScreen.mjs";
import { ICONS, STATE_ICONS } from "./icons";

const css = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const TOKENS = css("./tokens.css"), PARTS = css("./parts.css");
const namesIn = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/g)].map((found) => [found[1], found[2]]));
const DAY = namesIn(TOKENS.slice(0, TOKENS.indexOf("[data-theme"))), EVENING = { ...DAY, ...namesIn(TOKENS.slice(TOKENS.indexOf("[data-theme"))) };
const rgb = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
const contrast = (light: Record<string, string>, a: string, b: string) => { assert.ok(light[a] && light[b], `${a} or ${b} is no token`); return contrastRatio(rgb(light[a]), rgb(light[b])); };

const WORDS_MIN = 10, EDGE_MIN = 4.5;
/** What is written, and on which grounds it stands. */
const WORD_PAIRS: Record<string, string[]> = {
  "ink": ["panel", "panel-2", "field", "pick"], "ink-2": ["panel", "panel-2", "field"], "main-ink": ["main"], "tab-ink": ["tab"], "stop-ink": ["stop", "stop-2"],
  "on-frame": ["frame", "frame-2", "frame-3"], "on-frame-2": ["frame"], "live": ["frame"], "alert": ["frame"], "f-main-ink": ["f-main"], "f-chosen-ink": ["f-chosen"],
  "live-ink": ["live"], "alert-ink": ["alert"], "found-ink": ["found"], "danger-ink": ["panel", "panel-2", "field"],
};
/** Edges, focus rings and pictures that carry a meaning, and the ground beside them. */
const EDGE_PAIRS: Record<string, string[]> = {
  "edge": ["panel", "field"], "pick-line": ["panel"], "main": ["panel"], "on": ["panel"], "tab": ["panel"], "focus": ["panel"], "frame-line": ["frame"],
  "alert": ["frame-2"], "on-ink": ["on"], "main-ink": ["main-2"], "f-main": ["frame"],
};

for (const [name, light] of [["day", DAY], ["evening", EVENING]] as const) {
  test(`every pair of colours is easy to read by ${name}`, () => {
    for (const [ink, grounds] of Object.entries(WORD_PAIRS)) for (const ground of grounds) assert.ok(contrast(light, ink, ground) >= WORDS_MIN, `${ink} on ${ground}: ${contrast(light, ink, ground).toFixed(1)}`);
    for (const [edge, grounds] of Object.entries(EDGE_PAIRS)) for (const ground of grounds) assert.ok(contrast(light, edge, ground) >= EDGE_MIN, `${edge} beside ${ground}: ${contrast(light, edge, ground).toFixed(1)}`);
    for (const { disc } of Object.values(STATE_ICONS)) assert.ok(contrast(light, "st-ink", `st-${disc}`) >= EDGE_MIN, `white on st-${disc}: ${contrast(light, "st-ink", `st-${disc}`).toFixed(1)}`);
    const edgeOfDanger = Math.max(contrast(light, "stop", "panel"), contrast(light, "stop-line", "panel"));
    assert.ok(edgeOfDanger >= EDGE_MIN, `danger beside panel: ${edgeOfDanger.toFixed(1)}`);
  });
}

test("the parts take colours and sizes only from the tokens, and no letter is smaller than 18 px", () => {
  assert.doesNotMatch(PARTS, /#[0-9a-f]{3,8}\b|rgba?\(|[: ](?:white|black)\b(?!-)/i);
  for (const [, size] of PARTS.matchAll(/font(?:-size)?:([^;}]+)/g)) assert.match(size, /inherit|var\(--(t-|font)/, size);
  for (const [, rem] of TOKENS.matchAll(/--t-\w+:\s*([\d.]+)rem/g)) assert.ok(Number(rem) * 16 >= 18);
  for (const [, name] of PARTS.matchAll(/var\(--([\w-]+)/g)) assert.match(TOKENS, new RegExp(`--${name}:`), `--${name} is no token`);
});

test("one picture for one thing", () => {
  const drawings = [...Object.entries(ICONS), ...Object.entries(STATE_ICONS)].map(([name, drawing]) => [name, "fill" in drawing ? drawing.fill : "", "line" in drawing ? drawing.line : ""] as const);
  const seen = new Map<string, string>();
  for (const [name, fill, line] of drawings) {
    const shape = `${fill}|${line}`;
    assert.ok(shape.length > 5, `${name} is empty`);
    assert.equal(seen.get(shape), undefined, `${name} looks like ${seen.get(shape)}`);
    seen.set(shape, name);
  }
});

test("no state of a bar button changes the width of its edge, so its neighbours never move", () => {
  const states = [...PARTS.matchAll(/^\.k-bar-btn\.is-[^{]*\{([^}]*)\}/gm)].map(([, rules]) => rules);
  assert.ok(states.length > 3);
  for (const rules of states) assert.doesNotMatch(rules, /border(?:-width)?:/, rules);
});

test("Office glass controls use contrasting theme pairs in both palettes", () => {
  const aliases = Object.fromEntries([...TOKENS.matchAll(/--(bar-[\w-]+):\s*var\(--([\w-]+)\)/g)].map(([, name, source]) => [name, source]));
  const surface = aliases["bar-surface"], ink = aliases["bar-ink"];
  assert.notEqual(DAY[surface], EVENING[surface]);
  assert.notEqual(DAY[ink], EVENING[ink]);
  for (const light of [DAY, EVENING]) {
    for (const ground of [surface, aliases["bar-button"], aliases["bar-hover"]]) {
      assert.ok(contrast(light, ink, ground) >= WORDS_MIN);
      assert.ok(contrast(light, "bar-warning", ground) >= EDGE_MIN);
    }
    assert.ok(contrast(light, aliases["bar-selected-ink"], aliases["bar-selected"]) >= WORDS_MIN);
    assert.ok(contrast(light, aliases["bar-secondary"], surface) >= WORDS_MIN);
  }
});
