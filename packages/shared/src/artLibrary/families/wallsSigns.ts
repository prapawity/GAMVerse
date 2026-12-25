import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, MUSTARD, NAVY, PLUM, ROSE, TEAL, WALNUT, tone, wood } from "../materials.js";
import { BLACK, BRASS, LEAF_LIGHT, WHITE, wallGrid } from "./wallsCommon.js";
import { Painting, rowsToCubes } from "./wallsPainting.js";

// Room signs: a pictogram or a number on a small plate. Pictograms are drawn in screen rows, so no line gets lost.

/** Rows of the 2D view, all of the same odd width. */
type SignDef = { id: string; name: LocalText; search: readonly string[]; rows: readonly string[] };
const SIGNS: readonly SignDef[] = [
  {
    id: "meeting",
    name: { en: "Meeting room sign", th: "ป้ายห้องประชุม" },
    search: ["meeting", "ประชุม"],
    // Two people with shoulders, a speech bubble between their heads, and the table before them.
    rows: [
      "      #######      ",
      "      # # # #      ",
      "      #######      ",
      "  ###   ##    ###  ",
      " #####  #    ##### ",
      " #####       ##### ",
      "  ###         ###  ",
      "                   ",
      " #####       ##### ",
      "#######     #######",
      "#######     #######",
      "                   ",
      "###################",
      "###################",
    ],
  },
  {
    id: "toilet",
    name: { en: "Toilet sign", th: "ป้ายห้องน้ำ" },
    search: ["wc", "restroom", "สุขา", "ห้องน้ำ"],
    rows: [
      "  ##   #   ##  ",
      "  ##   #   ##  ",
      "       #       ",
      "###### #   ##  ",
      "###### #  #### ",
      "# ## # #  #### ",
      "# ## # # ######",
      " ####  # ######",
      " #  #  #  #  # ",
      " #  #  #  #  # ",
      " #  #  #  #  # ",
    ],
  },
  {
    id: "coffee",
    name: { en: "Coffee corner sign", th: "ป้ายมุมกาแฟ" },
    search: ["coffee", "cafe", "pantry", "กาแฟ"],
    rows: [
      "    #   #      ",
      "   #   #       ",
      "    #   #      ",
      " ##########    ",
      " ############# ",
      " ##########  ##",
      " ##########  ##",
      " ############# ",
      "  ########     ",
      "   ######      ",
      "############   ",
    ],
  },
  {
    id: "quiet",
    name: { en: "Quiet zone sign", th: "ป้ายเขตเงียบ" },
    search: ["silence", "sleep", "focus", "เงียบ", "ห้ามเสียงดัง"],
    rows: [
      "         ##### ",
      "            #  ",
      "   ###     #   ",
      "  ##      #####",
      " ##    ###     ",
      " ##      #     ",
      " ###    #      ",
      " ####  ###  ## ",
      "  ############ ",
      "   #########   ",
      "     #####     ",
    ],
  },
  {
    id: "phone",
    name: { en: "Phone room sign", th: "ป้ายห้องโทรศัพท์" },
    search: ["call", "booth", "โทรศัพท์"],
    rows: [
      "  ###          ",
      " #####   ###   ",
      " #####      #  ",
      " ####   ##   # ",
      "  ###     #  # ",
      "  ####    #  # ",
      "   ####        ",
      "    ##### ###  ",
      "     ######### ",
      "       ####### ",
      "         ###   ",
    ],
  },
  {
    id: "kitchen",
    name: { en: "Kitchen sign", th: "ป้ายห้องครัว" },
    search: ["food", "pantry", "ครัว", "อาหาร"],
    rows: [
      "  # # #    ##  ",
      "  # # #   ###  ",
      "  # # #   ###  ",
      "  # # #   ###  ",
      "  #####   ###  ",
      "   ###    ###  ",
      "    #     ###  ",
      "    #      #   ",
      "    #      #   ",
      "    #      #   ",
      "    #      #   ",
    ],
  },
  {
    id: "stairs",
    name: { en: "Stairs sign", th: "ป้ายบันได" },
    search: ["stairs", "up", "ขึ้น", "บันได"],
    rows: [
      "    #          ",
      "   ###     ####",
      "  #####    ####",
      "    #     #####",
      "    #   #######",
      "    #   #######",
      "       ########",
      "    ###########",
      "    ###########",
      "###############",
      "###############",
    ],
  },
  {
    id: "music",
    name: { en: "Music room sign", th: "ป้ายห้องดนตรี" },
    search: ["music", "game", "ดนตรี"],
    rows: [
      "      #########",
      "      #########",
      "      ##     ##",
      "      ##     ##",
      "      ##     ##",
      "      ##     ##",
      "  ######     ##",
      " #######  #####",
      " ####### ######",
      "  #####  ######",
      "          #### ",
    ],
  },
  {
    id: "wifi",
    name: { en: "Wi-Fi sign", th: "ป้ายไวไฟ" },
    search: ["internet", "wifi", "อินเทอร์เน็ต"],
    rows: [
      "   #########   ",
      "  ###########  ",
      " ###       ### ",
      "##   #####   ##",
      "    #######    ",
      "   ###   ###   ",
      "  ##       ##  ",
      "      ###      ",
      "     #####     ",
      "     #####     ",
      "      ###      ",
    ],
  },
];

const SIGN_W = 25,
  SIGN_H = 26;
/** Rounded plate on two pins, with a lighter rim. */
function iconSign(colour: Rgb, rows: readonly string[]): ArtGrid {
  const grid = wallGrid(SIGN_W, SIGN_H, 4),
    icon = new Painting(SIGN_W, SIGN_H);
  icon
    .fill((x, y) =>
      Math.min(x, y, SIGN_W - 1 - x, SIGN_H - 1 - y) === 1 ? tone(colour, 1.3) : y > SIGN_H - 3 ? tone(colour, 1.1) : colour,
    )
    .stamp((SIGN_W - rows[0]!.length) / 2, Math.round((SIGN_H - rowsToCubes(rows.length)) / 2), rows, { "#": WHITE });
  grid.box(6, 8, 0, 3, 8, 1, INK).box(SIGN_W - 9, 8, 0, 3, 8, 1, INK);
  return grid.softBox(0, 0, 1, SIGN_W, SIGN_H, 3, 2, (_x, _y, z, u, v) => (z < 3 ? tone(colour, 0.8) : icon.at(u, v)));
}

/** Door numbers, drawn in rows of the 2D view with strokes three cubes thick, so that no two of them look alike. */
const DIGITS = {
  1: [
    "    ###    ",
    "   ####    ",
    "  #####    ",
    " ######    ",
    "    ###    ",
    "    ###    ",
    "    ###    ",
    "    ###    ",
    "    ###    ",
    "    ###    ",
    "    ###    ",
    "    ###    ",
    "    ###    ",
    " ######### ",
    " ######### ",
  ],
  2: [
    "  #######  ",
    " ######### ",
    "###     ###",
    "###     ###",
    "        ###",
    "        ###",
    "       ### ",
    "      ###  ",
    "     ###   ",
    "    ###    ",
    "   ###     ",
    "  ###      ",
    " ###       ",
    "###########",
    "###########",
  ],
  3: [
    "  #######  ",
    " ######### ",
    "###     ###",
    "        ###",
    "        ###",
    "       ### ",
    "   ######  ",
    "   ######  ",
    "       ### ",
    "        ###",
    "        ###",
    "###     ###",
    "###     ###",
    " ######### ",
    "  #######  ",
  ],
  4: [
    "       ### ",
    "      #### ",
    "     ##### ",
    "    ###### ",
    "   ### ### ",
    "  ###  ### ",
    " ###   ### ",
    "###    ### ",
    "###########",
    "###########",
    "       ### ",
    "       ### ",
    "       ### ",
    "       ### ",
    "       ### ",
  ],
  5: [
    "########## ",
    "########## ",
    "###        ",
    "###        ",
    "###        ",
    "########   ",
    "#########  ",
    "       ### ",
    "        ###",
    "        ###",
    "        ###",
    "        ###",
    "       ### ",
    "#########  ",
    "########   ",
  ],
  6: [
    "    ###### ",
    "   ####### ",
    "  ###      ",
    " ###       ",
    "###        ",
    "########   ",
    "#########  ",
    "###    ### ",
    "###     ###",
    "###     ###",
    "###     ###",
    "###     ###",
    " ###   ### ",
    " ######### ",
    "  #######  ",
  ],
  7: [
    "###########",
    "###########",
    "        ###",
    "       ### ",
    "       ### ",
    "      ###  ",
    "      ###  ",
    "     ###   ",
    "     ###   ",
    "    ###    ",
    "    ###    ",
    "   ###     ",
    "   ###     ",
    "  ###      ",
    "  ###      ",
  ],
  8: [
    "   #####   ",
    "  #######  ",
    " ###   ### ",
    " ##     ## ",
    " ##     ## ",
    " ###   ### ",
    "  #######  ",
    "  #######  ",
    " ###   ### ",
    "###     ###",
    "###     ###",
    "###     ###",
    "####   ####",
    " ######### ",
    "  #######  ",
  ],
} as const satisfies Record<number, readonly string[]>;
const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const NUMBER_W = 21,
  NUMBER_H = 30;
/** Door number: a big raised figure on a plate with a brass line. */
function numberSign(colour: Rgb, number: (typeof NUMBERS)[number]): ArtGrid {
  const grid = wallGrid(NUMBER_W, NUMBER_H, 3),
    plate = new Painting(NUMBER_W, NUMBER_H).stamp(5, 5, DIGITS[number], { "#": CREAM.colour });
  grid.softBox(0, 0, 0, NUMBER_W, NUMBER_H, 2, 2, (_x, _y, _z, u, v) =>
    Math.min(u, v, NUMBER_W - 1 - u, NUMBER_H - 1 - v) === 1 ? BRASS : v > NUMBER_H - 2 ? tone(colour, 1.12) : colour,
  );
  return grid.box(0, 0, 2, NUMBER_W, NUMBER_H, 1, (_x, _y, _z, u, v) => plate.at(u, v));
}

const WELCOME_W = 64,
  WELCOME_H = 32;
/** Hanging board on two chains. */
function helloSign(colour: Rgb): ArtGrid {
  const grid = wallGrid(WELCOME_W, WELCOME_H, 4),
    h = 23,
    words = new Painting(WELCOME_W, h);
  words.centredText(0, WELCOME_W, 5, "HELLO", CREAM.colour, 2);
  for (const x of [6.5, WELCOME_W - 6.5])
    words
      .rect(x - 0.5, 4, 1, 7, LEAF_LIGHT)
      .rect(x + 0.5, 5, 2, 2, LEAF_LIGHT)
      .disc(x, 13, 3.6, ROSE.colour, 4)
      .disc(x, 13, 1.4, MUSTARD.colour);
  grid
    .softBox(0, 0, 0, WELCOME_W, h, 3, 2, wood(colour, 6, "x"))
    .box(0, 0, 2, WELCOME_W, h, 1, (_x, _y, _z, u, v) => words.at(u, v) ?? (v === 1 || v === h - 2 ? tone(colour, 0.76) : null));
  for (const x of [10, WELCOME_W - 12]) for (let y = h; y < WELCOME_H - 2; y += 1) grid.box(x + (y % 2), y, 1, 1, 1, 1, INK);
  return grid.box(9, WELCOME_H - 2, 0, 4, 2, 3, BRASS).box(WELCOME_W - 13, WELCOME_H - 2, 0, 4, 2, 3, BRASS);
}

const SIGN_COLOURS = [TEAL, CORAL, NAVY, MUSTARD, PLUM, BLACK] as const,
  NUMBER_PLATES = [WALNUT, HONEY, NAVY, TEAL, CORAL] as const;
const WORDS = ["sign", "room", "ป้าย", "ห้อง"];

export const SIGN_MODELS: readonly ArtModelDef[] = [
  ...SIGNS.flatMap(({ id, name, search, rows }) =>
    inFinishes(SIGN_COLOURS, (finish) => ({
      model: `sign-${id}`,
      category: "walls",
      name,
      search: [...WORDS, ...search],
      size: [SIGN_W, SIGN_H, 4],
      wall: 42,
      build: () => iconSign(finish.colour, rows),
    })),
  ),
  ...NUMBERS.flatMap((number) =>
    inFinishes(NUMBER_PLATES, (finish) => ({
      model: `sign-number-${number}`,
      category: "walls",
      name: { en: `Room number ${number}`, th: `ป้ายเลขห้อง ${number}` },
      search: [...WORDS, "number", "door", "เลขห้อง"],
      size: [NUMBER_W, NUMBER_H, 3],
      wall: 40,
      build: () => numberSign(finish.colour, number),
    })),
  ),
  ...inFinishes([WALNUT, HONEY, TEAL, CORAL], (finish) => ({
    model: "sign-hello",
    category: "walls",
    name: { en: "Hello board", th: "ป้ายไม้ต้อนรับ" },
    search: ["welcome", "greeting", "ยินดีต้อนรับ", "สวัสดี"],
    size: [WELCOME_W, WELCOME_H, 4],
    wall: 46,
    build: () => helloSign(finish.colour),
  })),
];
