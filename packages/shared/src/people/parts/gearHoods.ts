import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, type ArtGrid } from "../../voxelArt/artGrid.js";
import { band, bothSides, crown, fluff, towardViewer, type CubePaint, type HeadPainter, type HeadPlace } from "./headPlace.js";
import { feelers, GOLD, hood, opening, WHITE } from "./hood.js";

// Things somebody built and put over the head: stone men out of card and paint, a robot, a helmet for space, a lantern.
export const GEAR_HOODS = ["visitor", "lantern", "moss-golem", "ember-golem", "crystal-golem", "sand-golem", "robot", "astronaut"] as const;
export type GearHood = (typeof GEAR_HOODS)[number];

const GLOW = rgb("#ffe08a"), GLASS = rgb("#8fd8f0"), STEEL = rgb("#8a93b0"), SPREAD = 2.39996;

/** Blocks with cracks between them, some lighter than others. */
const stone = (c: Rgb, seed: number): CubePaint => (x, y, z) => {
  const row = Math.floor(y / 5), along = x + z + row * 3 + seed, column = Math.floor(along / 6);
  return y % 5 === 0 || along % 6 === 0 ? tone(c, 0.76) : tone(c, 0.94 + ((row * 5 + column * 3) % 4) * 0.05);
};
const golem = (g: ArtGrid, at: HeadPlace, c: Rgb, rim: number, seed: number) => hood(g, at, { paint: stone(c, seed), rim: tone(c, rim), out: 2.6 });

function crystals(g: ArtGrid, at: HeadPlace, colour: Rgb): void {
  const { box } = towardViewer(g, at);
  for (const [u, tall, wide] of [[-8, 10, 4], [-3, 17, 5], [3, 13, 5], [8, 9, 3]] as const) for (let k = 0; k < tall; k += 1) {
    const w = k > tall - 3 ? Math.max(1, wide - 2) : wide, from = Math.round(u - w / 2);
    for (let i = 0; i < w; i += 1) box(from + i, 23 + k, 1, 1, Math.max(2, w - 1), i === 0 ? tone(colour, 1.3) : i === w - 1 ? tone(colour, 0.8) : colour);
  }
}
/** A flower of paper that shines through the front and the back of the lantern. */
const FLOWER = [".oo.oo.", "ooo.ooo", ".o.#.o.", "ooo.ooo", ".oo.oo."];
function lanternFlower(g: ArtGrid, at: HeadPlace, z: number, low: number): void {
  FLOWER.forEach((row, v) => [...row].forEach((sign, u) => {
    if (sign !== ".") g.set(at.middle - 3 + u, at.bottom + low + FLOWER.length - 1 - v, z, sign === "#" ? WHITE : GLOW, ART_EFFECT.glow);
  }));
}

export const PAINT_GEAR_HOOD: HeadPainter<GearHood> = {
  /** A bald head from far away: two thin feelers with shining balls. */
  visitor: (g, at, c, trim) => { feelers(g, at, c, trim, 2.4, ART_EFFECT.glow); },
  /** The light inside makes the middle of the paper bright; ribs run around it. */
  lantern: (g, at, c, trim) => {
    const { box } = towardViewer(g, at), shine = (x: number, y: number, z: number) => {
      const away = Math.hypot(((at.side ? z - at.centre + 3 : x - at.middle) + 0.5) / 9, (y - at.bottom - (z > at.centre && !at.side ? 20 : 12)) / 9);
      return (y - at.bottom) % 5 === 0 ? tone(c, 0.74) : away < 0.45 ? mixRgb(c, GLOW, 0.8) : away < 0.8 ? mixRgb(c, GLOW, 0.42) : c;
    };
    hood(g, at, { paint: shine, rim: GLOW, out: 3.4, high: 25, neck: trim });
    band(g, at, 24, 26, trim, at.side ? -3 : -5);
    // The handle is a high arch.
    for (const [u, y, w, h] of [[-7, 25, 2, 8], [5, 25, 2, 8], [-6, 33, 2, 2], [4, 33, 2, 2], [-4, 35, 8, 2], [-1, 37, 2, 2]] as const) box(u, y, w, h, 2, trim);
    if (!at.side) { lanternFlower(g, at, at.front + 3, 18); lanternFlower(g, at, at.back - 4, 10); }
  },
  "moss-golem": (g, at, c, trim) => {
    golem(g, at, c, 0.7, 1); crown(g, at, 21, 28, fluff(trim), 2.8);
    if (!at.side) for (const [x, y] of [[-10, 21], [-4, 23], [6, 22], [9, 19]] as const) g.box(at.middle + x, at.bottom + y, at.front + 3, 3, 27 - y, 1, tone(trim, 0.92))
      .box(at.middle - x - 2, at.bottom + y - 4, at.back - 4, 3, 29 - y, 1, tone(trim, 0.92));
    const { box, ball } = towardViewer(g, at); box(2, 28, 1, 7, 2, tone(trim, 0.7)); ball(0, 34, 2.4, tone(trim, 1.3), 0, 1.6); ball(5, 35.5, 2.6, tone(trim, 1.2), 0, 1.6);
  },
  "ember-golem": (g, at, c, trim) => {
    golem(g, at, c, 0.7, 4);
    for (let i = 0; i < 9; i += 1) {
      const a = i * SPREAD, r = Math.sqrt(i / 9);
      g.softBox(at.middle + Math.cos(a) * at.width * 0.4 * r - 2, at.bottom + 25, at.centre + Math.sin(a) * at.depth * 0.36 * r - 2, 4, 6 - Math.round(r * 2), 4, 1,
        i % 3 ? tone(c, 0.86) : trim, i % 3 ? 0 : ART_EFFECT.glow);
    }
    const crack = [[-9, 18], [-8, 19], [-8, 20], [-7, 21], [5, 21], [6, 20], [6, 19], [7, 18]] as const;
    if (!at.side) for (const [x, y] of crack) g.box(at.middle + x, at.bottom + y, at.front + 3, 2, 1, 1, trim, ART_EFFECT.glow)
      .box(at.middle - x - 1, at.bottom + y - 6, at.back - 4, 2, 2, 1, trim, ART_EFFECT.glow);
  },
  "crystal-golem": (g, at, c, trim) => { golem(g, at, c, 0.72, 2); crystals(g, at, trim); },
  /** A cloth around the head, and the top of a sand castle. */
  "sand-golem": (g, at, c, trim) => {
    golem(g, at, c, 0.74, 3); band(g, at, 21, 24, (x, _y, z) => ((x + z) % 4 < 2 ? trim : tone(c, 1.2)), 4); band(g, at, 27, 30, tone(c, 1.12), -1);
    band(g, at, 30, 33, c, at.side ? -3 : -4);
    if (!at.side) g.softBox(at.middle - 3, at.bottom + 20, at.front + 4, 6, 6, 2, 2, trim);
  },
  robot: (g, at, c, trim) => {
    const rivet = (x: number, y: number, z: number) => (y - at.bottom === 18 || y - at.bottom === 3) && (x + z) % 4 === 0;
    hood(g, at, { paint: (x, y, z) => (rivet(x, y, z) ? tone(c, 0.7) : c), rim: tone(c, 0.68), out: 2.6, neck: STEEL });
    const { box, ball } = towardViewer(g, at), z = Math.round(at.centre);
    box(-1, 25, 2, 9, 2, tone(c, 0.7)); ball(0, 35.5, 2.6, trim, ART_EFFECT.glow);
    bothSides((s) => { g.softBox(s < 0 ? at.left - 6 : at.right + 3, at.bottom + 7, z - 3, 3, 8, 7, 1, trim); });
    if (at.side) return;
    for (const x of [-6, -2, 2, 6]) g.box(at.middle + x - 1, at.bottom + 21, at.front + 3, 2, 2, 1, x % 4 ? trim : GOLD);
    // A door with two lamps at the back.
    g.box(at.middle - 6, at.bottom + 7, at.back - 4, 12, 9, 1, (_x, _y, _z, u, v) => (u === 0 || v === 0 || u === 11 || v === 8 ? tone(c, 0.7) : null))
      .box(at.middle - 3, at.bottom + 11, at.back - 4, 2, 2, 1, trim).box(at.middle + 1, at.bottom + 11, at.back - 4, 2, 2, 1, GOLD);
  },
  /** A round helmet with a ring at the neck and an edge of glass around the face. */
  astronaut: (g, at, c, trim) => {
    const open = opening(at), edge = (x: number, y: number) => {
      const u = (at.side ? 0 : Math.abs(x - at.middle + 0.5)) / 13, v = Math.max(0, y - at.bottom - 6) / 13.4; return u ** 4 + v ** 4 < 1;
    };
    hood(g, at, { paint: (x, y, z) => (z > open - 3 && edge(x, y) ? STEEL : c), rim: GLASS, out: 3.6, high: 28, neck: STEEL });
    const z = Math.round(at.centre);
    bothSides((s) => {
      g.softBox(s < 0 ? at.left - 6 : at.right + 4, at.bottom + 7, z - 3, 2, 8, 7, 1, STEEL).box(s < 0 ? at.left - 6 : at.right + 5, at.bottom + 9, z - 1, 1, 4, 3, trim);
    });
    const { box, ball } = towardViewer(g, at), aerial = at.side ? -5 : 9; box(aerial, 22, 1, 9, 2, STEEL); ball(aerial + 0.5, 31.5, 1.7, trim, ART_EFFECT.glow);
    // A flag of its own on the back: a planet with a ring.
    if (!at.side) g.box(at.middle - 9, at.bottom + 20, at.front + 4, 4, 2, 1, WHITE).ball(at.middle, at.bottom + 13, at.back - 4, 4.4, 4.8, 2, trim)
      .box(at.middle - 7, at.bottom + 13, at.back - 6, 14, 1, 1, GOLD);
  },
};
