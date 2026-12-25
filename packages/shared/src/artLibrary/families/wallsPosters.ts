import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, CREAM, INK, MUSTARD, NAVY, PLUM, ROSE, TEAL, rgb, tone } from "../materials.js";
import { LEAF_DARK, LEAF_LIGHT, WHITE, wallGrid } from "./wallsCommon.js";
import { cloud, glints, palm, pine } from "./wallsMotifs.js";
import { Painting, scattered } from "./wallsPainting.js";

// Posters without a frame: a sheet of paper with a white margin, held by strips of tape, one corner curling up.

const PAPER_W = 32,
  PAPER_H = 44,
  POSTER_D = 3;
/** The printed area starts this far from the edge of the sheet. */
const MARGIN = 2;
const CURL = 5;
/** Words stand above the corner that curls up. */
const WORD_Y = 3;
const PRINT_W = PAPER_W - MARGIN * 2,
  PRINT_H = PAPER_H - MARGIN * 2;

type Poster = { id: string; name: LocalText; search: readonly string[]; print: (canvas: Painting, colour: Rgb) => void };

const mirrored = (halves: readonly string[]) => halves.map((half) => half + [...half].reverse().join(""));
const SLEEPY_CAT: readonly string[] = mirrored([
  "  kk      ",
  "  kpk     ",
  "  kppkkkkk",
  "  kkkkkkkk",
  "  kkkkkkkk",
  "  kkwwkkkk",
  "  kwkkwkkk",
  "  kkkkkkkp",
  " kkkkkkkkw",
  " kkkkkkkkk",
  "kkkkkkkkkk",
  "kkkkkkkkkk",
  "kkkkkkkkkk",
  " kkwwkkkkk",
]);
const DINO: readonly string[] = [
  "            ggggggg ",
  "           ggggggggg",
  "           ggwkggggg",
  "           ggkkggggg",
  "           ggggggggg",
  "           ggggwwwww",
  "           ggggrrr  ",
  "   d       ggggggg  ",
  "g  dd     gggglll   ",
  "gg  gg   ggggglll   ",
  "ggg gggggggggglllgg ",
  " gggggggggggggllllg ",
  " ggggggggggggglll   ",
  "  gggggggggggglll   ",
  "   ggggggggggggl    ",
  "     ggggg gggg     ",
  "     ggg    ggg     ",
  "     gggg   gggg    ",
];

const POSTERS: readonly Poster[] = [
  {
    id: "beach",
    name: { en: "Poster, day at the beach", th: "โปสเตอร์วันพักผ่อนริมทะเล" },
    search: ["travel", "sea", "ทะเล", "ท่องเที่ยว"],
    print: (canvas, colour) => {
      canvas.bands(PRINT_H, [[tone(colour, 1.05), 9], [tone(colour, 1.2), 7], [rgb("#ffe3a3"), 24]]);
      canvas.disc(18, 24, 6.4, rgb("#fff3c9")).rect(0, 12, PRINT_W, 8, rgb("#3fb3c4")).rect(0, 19, PRINT_W, 1, rgb("#9fe6e0"));
      glints(canvas, 0, 13, PRINT_W, 6, rgb("#c9f5ea"));
      canvas.ridge((x) => 13.5 - x * 0.12 + Math.sin(x / 3), rgb("#ffdf9a"));
      palm(canvas, 5, 10, 18, rgb("#9a5f3f"), LEAF_DARK);
      // A striped parasol with a towel.
      canvas.line(21, 9, 21, 17, WHITE).where(
        (x, y) => y > 15 && Math.hypot(x - 21, (y - 16) * 1.2) < 6,
        (x) => (((x + 30) >> 1) % 2 ? WHITE : CORAL.colour),
        [14, 15, 28, 23],
      );
      canvas.centredText(0, PRINT_W, WORD_Y, "BEACH", colour);
    },
  },
  {
    id: "vinyl",
    name: { en: "Poster, record night", th: "โปสเตอร์คืนแผ่นเสียง" },
    search: ["music", "concert", "record", "ดนตรี", "แผ่นเสียง"],
    print: (canvas, colour) => {
      canvas.fill((x, y) =>
        Math.floor((Math.atan2(y - 24, x - 14) / Math.PI + 1) * 9) % 2 ? tone(MUSTARD.colour, 1.1) : MUSTARD.colour,
      );
      canvas
        .disc(14, 24, 12, INK)
        .ring(14, 24, 10, 1, rgb("#5a5070"))
        .ring(14, 24, 7.6, 1, rgb("#5a5070"))
        .disc(14, 24, 5, colour)
        .disc(14, 24, 1.4, WHITE);
      canvas.where((x, y) => {
        const a = Math.atan2(y - 24, x - 14),
          d = Math.hypot(x - 14, y - 24);
        return d > 5.4 && d < 11 && ((a > 0.6 && a < 0.95) || (a < -2.2 && a > -2.55));
      }, rgb("#6d6488"));
      canvas
        .path(
          [[25, 36], [25, 26], [20, 21]],
          CREAM.colour,
          2,
        )
        .rect(0, 0, PRINT_W, 10, INK)
        .centredText(0, PRINT_W, WORD_Y, "JAZZ", tone(MUSTARD.colour, 1.15));
    },
  },
  {
    id: "coffee",
    name: { en: "Poster, latte heart", th: "โปสเตอร์ลาเต้ลายหัวใจ" },
    search: ["coffee", "cafe", "กาแฟ", "คาเฟ่"],
    print: (canvas, colour) => {
      canvas
        .fill(tone(colour, 1.05))
        .disc(14, 24, 13, tone(colour, 0.84))
        .disc(14, 25, 12, CREAM.colour)
        .disc(14, 25, 9.4, WHITE)
        .disc(14, 25, 8, rgb("#9a5f3f"));
      // The heart in the milk foam.
      canvas.where((x, y) => {
        const dx = Math.abs(x + 0.5 - 14),
          dy = y + 0.5 - 20;
        return dy > 0 && dy < 9 && dx < (dy < 5 ? dy : 5) && !(dy > 7 && (dx < 1 || dx > 4));
      }, rgb("#ffe8c4"));
      canvas.rect(24, 23, 4, 4, CREAM.colour);
      canvas.centredText(0, PRINT_W, WORD_Y, "BREW", WHITE);
    },
  },
  {
    id: "planet",
    name: { en: "Poster, ringed planet", th: "โปสเตอร์ดาวเคราะห์มีวงแหวน" },
    search: ["space", "planet", "อวกาศ", "ดาว"],
    print: (canvas, colour) => {
      canvas
        .bands(PRINT_H, [[rgb("#2c2a63"), 14], [rgb("#3d3a86"), 12], [rgb("#5a4aa0"), 14]])
        .fill(scattered(0.05, 4, [WHITE, rgb("#ffd9a0"), rgb("#a8d8ff")]));
      const ring = (front: boolean) =>
        canvas.where(
          (x, y) => {
            const dx = x + 0.5 - 14,
              dy = y + 0.5 - 25,
              a = dx * 0.94 + dy * 0.34,
              b = dy * 0.94 - dx * 0.34,
              d = Math.hypot(a / 13, b / 4);
            return d < 1 && d > 0.72 && b < 0 === front;
          },
          (x) => (x % 5 ? rgb("#ffd98a") : rgb("#f0b860")),
        );
      ring(false);
      canvas.disc(14, 25, 8, (x, y) =>
        ((y * 2 + x) >> 2) % 3 === 0 ? tone(colour, 1.24) : x + y < 32 ? tone(colour, 0.84) : colour,
      );
      ring(true);
      canvas
        .disc(5, 14, 2.6, rgb("#9fd8d0"))
        .disc(24, 36, 1.8, rgb("#ffb0c0"))
        .centredText(0, PRINT_W, WORD_Y, "ORBIT", rgb("#ffe9b0"));
    },
  },
  {
    id: "dino",
    name: { en: "Poster, little dinosaur", th: "โปสเตอร์ไดโนเสาร์น้อย" },
    search: ["dinosaur", "cute", "ไดโนเสาร์"],
    print: (canvas, colour) => {
      canvas.fill(tone(colour, 1.24)).disc(8, 33, 4, rgb("#fff0b8"));
      cloud(canvas, 16, 33, 5, WHITE);
      canvas.ridge((x) => 13 + Math.sin(x / 4) * 1.4, LEAF_LIGHT);
      pine(canvas, 3, 13, 9, LEAF_DARK);
      canvas.stamp(5, 11, DINO, { g: rgb("#56b97a"), l: rgb("#d9f2a8"), d: rgb("#ff9a5e"), w: WHITE, k: INK, r: rgb("#e2463f") });
      canvas.rect(0, 0, PRINT_W, 10, colour).centredText(0, PRINT_W, WORD_Y, "ROAR", WHITE);
    },
  },
  {
    id: "nap",
    name: { en: "Poster, sleeping cat", th: "โปสเตอร์แมวนอนหลับ" },
    search: ["cat", "sleep", "แมว", "นอน"],
    print: (canvas, colour) => {
      canvas.fill((_x, y) => (y % 8 < 4 ? colour : tone(colour, 1.08))).disc(14, 22, 12.4, tone(colour, 1.4));
      canvas
        .rect(2, 11, 24, 3, ROSE.colour)
        .rect(3, 14, 22, 1, tone(ROSE.colour, 1.2))
        .stamp(4, 14, SLEEPY_CAT, { k: rgb("#4a4066"), p: rgb("#ff9fae"), w: WHITE });
      canvas.text(17, 29, "Z", WHITE).text(22, 32, "Z", WHITE).centredText(0, PRINT_W, WORD_Y, "SNOOZE", WHITE);
    },
  },
  {
    id: "mushrooms",
    name: { en: "Poster, mushroom chart", th: "โปสเตอร์รวมเห็ดน่ารัก" },
    search: ["mushroom", "nature", "plants", "เห็ด", "ธรรมชาติ"],
    print: (canvas, colour) => {
      // Four big mushrooms, two and two, on pale paper.
      const caps: readonly Rgb[] = [colour, MUSTARD.colour, TEAL.colour, rgb("#a8745a")];
      canvas.fill(CREAM.colour);
      caps.forEach((cap, i) => {
        const cx = 7 + (i % 2) * 14,
          y = i < 2 ? 21 : 3;
        canvas
          .rect(cx - 2, y, 4, 8, rgb("#d9b98c"))
          .where((px, py) => py >= y + 6 && Math.hypot((px + 0.5 - cx) / 6, (py - y - 6) / 8) < 1, cap, [
            cx - 7,
            y + 6,
            cx + 7,
            y + 15,
          ])
          .rect(cx - 6, y + 6, 12, 1, tone(cap, 0.75));
        canvas
          .rect(cx - 4, y + 9, 2, 2, WHITE)
          .rect(cx + 1, y + 8, 2, 2, WHITE)
          .rect(cx - 1, y + 11, 2, 2, WHITE);
      });
    },
  },
];

const TAPE = rgb("#ffe08a");
function hangPoster(colour: Rgb, { print }: Poster): ArtGrid {
  const canvas = new Painting(PRINT_W, PRINT_H, MARGIN),
    grid = wallGrid(PAPER_W, PAPER_H, POSTER_D);
  print(canvas, colour);
  grid.box(
    0,
    0,
    0,
    PAPER_W,
    PAPER_H,
    2,
    (_x, _y, _z, u, v) => canvas.at(u - MARGIN, v - MARGIN) ?? (v === 0 ? tone(WHITE, 0.86) : WHITE),
  );
  // The lower right corner comes loose: cut it away and lay the folded paper on the sheet.
  grid.shape(PAPER_W - CURL, 0, 0, CURL, CURL, 2, (u, v) => u - v > 0, null);
  grid.shape(
    PAPER_W - CURL,
    0,
    2,
    CURL,
    CURL,
    1,
    (u, v) => u - v <= 0,
    (_x, _y, _z, u, v) => (v - u === 0 ? tone(WHITE, 0.8) : tone(WHITE, 0.94)),
  );
  // Tape across the two upper corners and the lower left one.
  for (const [x, y] of [[0, PAPER_H - 4], [PAPER_W - 6, PAPER_H - 4], [0, 1]] as const)
    grid.box(x, y, 2, 6, 3, 1, (_x, _y, _z, u) => (u % 3 === 0 ? tone(TAPE, 0.9) : TAPE));
  return grid;
}

export const POSTER_MODELS: readonly ArtModelDef[] = POSTERS.flatMap((poster) =>
  inFinishes([CORAL, TEAL, NAVY, PLUM, MUSTARD], (finish) => ({
    model: `poster-${poster.id}`,
    category: "walls",
    name: poster.name,
    search: ["poster", "print", "โปสเตอร์", ...poster.search],
    size: [PAPER_W, PAPER_H, POSTER_D],
    wall: 32,
    build: () => hangPoster(finish.colour, poster),
  })),
);
