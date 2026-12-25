import { artNoise, hexRgb as rgb, toneRgb, type Rgb } from "../voxelArt/artColour.js";
import type { ArtPaint } from "../voxelArt/artGrid.js";
import type { ArtFinish } from "./artModelTypes.js";

// The colours and surfaces that every model is made of. Taking them from here keeps the whole library one family.

type Finish = ArtFinish & { colour: Rgb };
const finish = (id: string, en: string, th: string, hex: string): Finish => ({ id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex) });

export const OAK = finish("oak", "oak", "ไม้โอ๊ก", "#d9a066");
export const HONEY = finish("honey", "honey wood", "ไม้สีน้ำผึ้ง", "#c98748");
export const WALNUT = finish("walnut", "walnut", "ไม้วอลนัต", "#8a5a3c");
export const BIRCH = finish("birch", "birch", "ไม้เบิร์ช", "#ecd0a0");
export const WHITEWOOD = finish("white", "white", "ขาว", "#f3eee6");
export const DARKWOOD = finish("dark", "dark wood", "ไม้เข้ม", "#5a3f48");
export const WOODS = [OAK, HONEY, WALNUT, BIRCH, WHITEWOOD, DARKWOOD] as const;

export const TEAL = finish("teal", "teal", "เขียวน้ำทะเล", "#3fa79a");
export const CORAL = finish("coral", "coral", "ส้มปะการัง", "#e8735f");
export const NAVY = finish("navy", "navy", "กรมท่า", "#46569c");
export const MOSS = finish("moss", "moss", "เขียวมอส", "#7f9c4e");
export const PLUM = finish("plum", "plum", "ม่วงพลัม", "#8d62b8");
export const ROSE = finish("rose", "rose", "ชมพูกุหลาบ", "#ec93a5");
export const MUSTARD = finish("mustard", "mustard", "เหลืองมัสตาร์ด", "#e9b44c");
export const CREAM = finish("cream", "cream", "ครีม", "#f6ead2");
export const SLATE = finish("slate", "slate", "เทาหินชนวน", "#69768c");
export const FABRICS = [TEAL, CORAL, NAVY, MOSS, PLUM, ROSE, MUSTARD, CREAM, SLATE] as const;

/** Colours without a finish: metal, rubber, paper, light, leaves. */
export const INK: Rgb = rgb("#3a3346");
export const RUBBER: Rgb = rgb("#221d2b");
export const METAL: Rgb = rgb("#aab2c4");
export const PAPER: Rgb = rgb("#fbf7ee");
export const LAMP_LIGHT: Rgb = rgb("#ffe9a8");
export const LEAVES: readonly Rgb[] = ["#3f9150", "#55ad57", "#74c763", "#2f7546"].map(rgb);

const steps = (n: number, size: number) => Math.floor(n / size);
const within = (n: number, size: number) => ((n % size) + size) % size;

/** Boards that run along one axis, `board` cubes wide, with a dark joint between them and a few long grain strokes. */
export function wood(colour: Rgb, board = 7, along: "x" | "y" | "z" = "x"): ArtPaint {
  return (x, y, z) => {
    const [length, across] = along === "x" ? [x, z] : along === "z" ? [z, x] : [y, x];
    if (within(across, board) === board - 1) return toneRgb(colour, 0.86);
    const shade = 1 + (artNoise(steps(across, board), 3) - 0.5) * 0.09;
    return toneRgb(colour, artNoise(steps(length, 9), across, 5) > 0.84 ? shade * 0.93 : shade);
  };
}
/** Woven cloth: plain, with a few lighter stitches two cubes wide. */
export const cloth = (colour: Rgb): ArtPaint => (x, y, z) => (artNoise(x >> 1, y >> 1, z >> 1) > 0.88 ? toneRgb(colour, 1.05) : colour);
/** Leaves in clumps of two cubes. Pass other greens, or pinks for blossom. */
export const foliage = (tones: readonly Rgb[] = LEAVES): ArtPaint => (x, y, z) => tones[Math.min(tones.length - 1, Math.floor(artNoise(x >> 1, y >> 1, z >> 1) * (tones.length - 0.6)))]!;
/** Stone with darker patches. */
export const stone = (colour: Rgb): ArtPaint => (x, y, z) => (artNoise(x >> 2, y >> 2, z >> 2) > 0.78 ? toneRgb(colour, 0.92) : artNoise(x, y, z, 3) > 0.95 ? toneRgb(colour, 1.08) : colour);

/** Pictures for screens, 0-based from the lower left. Every desk can show other work. */
export const SCREENS: readonly ((u: number, v: number) => Rgb)[] = [
  // Code with coloured words.
  (u, v) => (v % 2 === 0 || u < 2 + ((v * 7) % 4) || u > 6 + ((v * 5) % 9) ? rgb("#262a45") : [rgb("#8be0c4"), rgb("#ffb37a"), rgb("#9cb4ff"), rgb("#ff93b5")][v % 4]!),
  // A chart beside a menu.
  (u, v) => (u < 4 ? rgb("#7a86e0") : v > 9 ? rgb("#dfe6ff") : u > 5 && u % 3 !== 0 && v < 2 + ((u * 5) % 7) ? rgb("#ff9f7a") : rgb("#f5f7ff")),
  // A drawing program.
  (u, v) => (u > 11 ? rgb("#e6e2f7") : (u - 6) ** 2 + (v - 6) ** 2 < 10 ? rgb("#ff8fb0") : v < 4 ? rgb("#8fd6c8") : rgb("#cfe7ff")),
  // People in a call.
  (u, v) => (u % 6 === 5 || v % 5 === 4 ? rgb("#3d3a5c") : [rgb("#ffd6a5"), rgb("#bde0fe"), rgb("#cdeac0"), rgb("#ffc8dd")][(steps(u, 6) + steps(v, 5)) % 4]!),
];
export const screen = (kind: number): ArtPaint => { const picture = SCREENS[kind % SCREENS.length]!; return (_x, _y, _z, u, v) => picture(u, v); };

export { rgb, toneRgb as tone, artNoise as noise };
