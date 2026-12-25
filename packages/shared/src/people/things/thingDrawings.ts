import { plate } from "../pictureBlock.js";
import { PAINT as C, type ThingModel } from "./thing.js";

/**
 * Things as the pictures of the 2D map show them. Seen from above, the depth of a bowl or a box counts as height: from the
 * side a plate would stand upright before the face. So these are drawn pixel by pixel, always from the side by which the
 * thing is known. Their right end is away from the body, or ahead of it. The 3D view keeps the models of cubes.
 */
type Drawing = { rows: readonly string[]; /** Pixel in the palm: from the left, and from below. */ grip: readonly [number, number] };
/** `all`: the same from every side. `front` is for the front and the back. A second drawing shows the thing at work. */
type Drawings = { all?: Drawing; front?: Drawing; side?: Drawing; working?: { front?: Drawing; side?: Drawing } };

const COLOURS: Readonly<Record<string, number>> = {
  w: C.white, c: C.cream, k: C.ink, r: C.red, R: C.wine, o: C.orange, y: C.gold, a: C.amber, g: C.leaf, G: C.moss, t: C.teal, T: 0x0f625e, s: C.sky, b: C.blue, n: C.navy, v: C.violet, V: 0x58318f, p: C.pink, P: C.rose, u: C.wood, U: C.bark,
  e: C.steel, E: C.slate, f: C.coffee, h: 0xdfe8f2, l: 0x9fe6ff, Y: 0xffd84a, O: 0xffb35c, m: 0xe6b27c, D: 0x5e1424, B: 0xd39a55, d: 0xa8743a,
};

const straight = (rows: number, row: string) => Array.from({ length: rows }, () => row);
/** A drawing by a rule: (x, y) counts from the lower left corner. */
const ruled = (wide: number, high: number, sign: (x: number, y: number) => string): string[] => Array.from({ length: high }, (_row, v) => Array.from({ length: wide }, (_cell, x) => sign(x, high - 1 - v)).join(""));

const CANOPY = { half: 16.5, high: 11, gores: 6, scallop: 2.4, pole: 29, aside: 6 };
/** The cloth ends in arcs between dark rib ends; below them its dark inner side shows. */
function openUmbrella(): Drawing {
  const { half, high, gores, scallop, pole, aside } = CANOPY, wide = half * 2, shaft = Math.floor(half) + aside;
  return { grip: [shaft + 1, 2], rows: ruled(wide, pole + high + 2, (x, y) => {
    const up = y - pole, onShaft = x === shaft || x === shaft + 1;
    if (up >= high) return x === Math.floor(half) ? "y" : ".";
    const u = up < 0 ? 2 : (x + 0.5 - half) / (half * Math.sqrt(1 - (up / (high + 0.5)) ** 2));
    if (Math.abs(u) < 1) {
      const at = (Math.asin(u) / Math.PI + 0.5) * gores, gore = Math.floor(at), edge = scallop * Math.sin((at - gore) * Math.PI);
      if (up >= edge) return up < 1 ? "k" : gore % 2 ? "c" : gore > 3 ? "R" : "r";
      if (up > 0) return "D";
    }
    return !onShaft ? "." : y < 5 ? "U" : x === shaft ? "h" : "E";
  }) };
}
/** Two round halves, one dark hole, a thin neck and a head with pegs. Drawn with the neck to the left, where the other hand is. */
function strings(size: number, wood: string, edge: string): { front: Drawing; side: Drawing } {
  const wide = Math.round(29 * size), high = Math.round(14 * size), big = [wide - 6 * size, 5.6 * size], small = [wide - 13 * size, 7 * size], neck = wide - 15 * size;
  const inside = (x: number, y: number, [cx, cy]: number[], r: number) => Math.hypot(x + 0.5 - cx!, y + 0.5 - cy!) <= r;
  const rows = ruled(wide, high, (x, y) => {
    const along = Math.floor(7.4 * size + (neck - x) * 0.3), head = x < 4;
    if (x < neck + 5 * size && y >= along - (head ? 1 : 0) && y < along + (head ? 3 : 2)) return head ? (y === along + 2 && x % 2 ? "h" : edge) : x % 3 ? "U" : "y";
    if (inside(x, y, [wide - 10.5 * size, 6.6 * size], 1.9 * size)) return "k";
    if (inside(x, y, big, 5.6 * size - 1) || inside(x, y, small, 4.2 * size - 1)) return x === Math.round(wide - 4 * size) && Math.abs(y + 0.5 - big[1]!) < 2 ? "U" : wood;
    return inside(x, y, big, 5.6 * size) || inside(x, y, small, 4.2 * size) ? edge : ".";
  });
  const grip = Math.round(wide - 7 * size), up = Math.round(5 * size);
  return { front: { rows, grip: [grip, up] }, side: { rows: rows.map((row) => [...row].reverse().join("")), grip: [wide - 1 - grip, up] } };
}
const ROD = { wide: 20, high: 31, butt: 7, float: 10 };
/** The line hangs from the tip, with a float on it. */
const fishingRod = (): Drawing => ({ grip: [2, 4], rows: ruled(ROD.wide, ROD.high, (x, y) => {
  const at = 1 + (y / ROD.high) ** 1.4 * (ROD.wide - 5), last = ROD.wide - 3;
  if (y < ROD.butt) return x === 1 || x === 2 ? (y === ROD.butt - 1 ? "y" : "U") : x === 3 && y > 3 ? "e" : ".";
  if (Math.abs(x - Math.floor(at)) < (y < 18 ? 1 : 0.5) || x === Math.floor(at) + 1 && y < 18) return y % 6 ? "a" : "y";
  if (y >= ROD.float - 2 && y < ROD.float + 2 && x >= last - 1 && x <= last + 1) return y >= ROD.float ? "r" : "w";
  return x === last && y >= ROD.float && y < ROD.high ? "h" : ".";
}) });

const CONE = ["YYYYYYYYYYY", ".vvpppvvvpp", ".vpppvvvpp.", "..ppvvvppp.", "..pvvvppp..", "...vvppp...", "...vpppv...", "....ppv....", "....pvv...."], BURST = ["..YY......rr......pp", "..YY......rr......pp", "ss....gg......YY....", "ss....gg......YY..oo", "...........ss.....oo", "..rr...pp..ss..gg...", "..rr...pp......gg...", ".......pp..YY......."], CURLS = ["rr...ss..gg", ".r..ss...g.", "rr...s..gg.", "r...ss..g.."];
const CAN = ["....UUUU.......", "...U....U......", "...U....U....yy", "..tttttttt..tyy", "..sttttttt.tt..", "..yyyyyyyttt...", "..stttttttt....", "..ttttttttT....", "...TTTTTTT....."];
const POURING = [...CAN.slice(0, 5), "..yyyyyyyttt..s", "..stttttttt..s.", "..ttttttttT.s.s", "...TTTTTTT...s."];
const CAMERA = ["..eee.r...", "kkkkkkk...", "keekkkkEEE", "kkkkkkkEsl", "kkkkkkkEEE", "eeeeeee..."];
const FIRED = [...BURST, ...[...CURLS, ...CONE].map((row) => `....${row}`)];
const CUP = ["..Yyyyyyya..", "yyYyyyyyyaaa", "y.Yywwyyya.a", ".yYyyyyyyaa.", "...yyyyya...", ".....ya.....", ".....ya.....", "..RRRRRRRR..", ".RRRRRRRRRR."];
const HAMMER_HEAD = ["hhyeeeeeyhh", "hhyeeeeeyhh", "hhyeeeeeyhh", "EEaEEEEEaEE", "EEaEEEEEaEE"];

export const THING_DRAWINGS = {
  coffee: { all: { rows: [".fffff...", "wwwwwwww.", "wwwwwww.w", "ooooooo.w", "wwwwwwww.", "wwwwwww..", ".ccccc..."], grip: [1, 2] } },
  "thai-tea": { all: { rows: ["....gg", "...g..", "ccgccc", "cccccc", "oooooo", "Oooooo", "Oooooo", ".Oooo.", ".oooo."], grip: [1, 2] } },
  cola: { all: { rows: [".eeee.", "rrrrrr", "rwwrrr", "rrwwwr", "rrrrww", "rrrrrr", "rrrrrr", ".eeee."], grip: [1, 2] } },
  "bubble-tea": { all: { rows: ["....vv", "...v..", "ppvppp", "pppppp", "mmmmmm", "mmmmmm", "mfmmfm", ".fmfm.", ".mfmf."], grip: [1, 2] } },
  "water-bottle": { all: { rows: [".ww.", ".ww.", "llss", "lsss", "bbbb", "bwwb", "bbbb", "lsss", "lsss", "ssss"], grip: [1, 3] } },
  "som-tam": { side: { rows: ["....gg.r.....", "...ggrgyg....", "..ygrggygrg..", "wwwwwwwwwwwww", "wwwwwwwwwwwww", ".bbbbbbbbbbb."], grip: [1, 1] } },
  noodles: { side: { rows: ["..........UU", "........UU.u", "......UU.uu.", "..ywwgyuu...", ".yyygyywggy.", "wwwwwwwwwwww", "rryrryrryrry", ".rrrrrrrrrr.", "..RRRRRRRR..", "....cccc...."], grip: [2, 3] } },
  cake: { front: { rows: [".Y....Y....Y.", ".o....o....o.", ".s....s....s.", "wrwwwwrwwwwrw", "wwwwwwwwwwwww", "pwwpwwpwwpwwp", "ppppppppppppp", "ppppppppppppp", "ccccccccccccc", "eeeeeeeeeeeee"], grip: [11, 4] }, side: { rows: [".Y...Y...Y.", ".o...o...o.", ".s...s...s.", "wrwwwrwwwrw", "wwwwwwwwwww", "pwwpwwpwwpw", "ppppppppppp", "ccccccccccc", "eeeeeeeeeee"], grip: [1, 2] } },
  banana: { all: { rows: [".......UU.", ".......gU.", ".......YY.", "......YYYa", ".....YYYYa", "....YYYYa.", "..YYYYYaa.", "UUYYYYaa..", "UUYaaa...."], grip: [5, 2] } },
  apple: { all: { rows: ["...U.gg", "...Ugg.", ".rrrrr.", "rwprrrR", "rprrrrR", "rrrrrrR", "rrrrrRR", ".rRRR.."], grip: [2, 1] } },
  "ice-cream": { all: { rows: ["...r...", "..www..", ".wwwww.", ".ccccc.", "ppppppp", "pwppppP", ".aUaUa.", ".UaUaU.", "..UaU..", "..aUa..", "...U..."], grip: [3, 2] } },
  laptop: { side: { rows: ["..........le", ".........lle", ".........lee", "........lle.", "........lle.", "........lee.", "eeeeeeeeeee.", "EEEEEEEEEEE."], grip: [2, 1] } },
  tablet: { side: { rows: [".......kkkkk", ".....kklollk", "...kklgllvlk", ".kklollyllkk", "klPllblkkk..", "kkkkkkk....."], grip: [2, 1] } },
  phone: { front: { rows: ["PPPPP", "PkkPP", "PPPPP", "PPPPP", "PPPPP", "PwwwP", "PPPPP", "PPPPP"], grip: [2, 2] }, side: { rows: ["PPPPP", "PlllP", "PbblP", "PbblP", "PlllP", "PggoP", "PlllP", "PPPPP"], grip: [2, 2] }, working: { side: { rows: ["PPPPP", "PkkPP", "PPPPP", "PPPPP", "PPPPP", "PwwwP", "PPPPP", "PPPPP"], grip: [2, 2] } } },
  book: { side: { rows: ["ggggggGG", "gyyyygGG", "gggggggG", "gyyygggG", "gggggggG", "gggggggG", "wwwwwwwG", "ggggggGG"], grip: [1, 1] } },
  notebook: { side: { rows: ["eveveveve", "vvvvvvvvv", "vwwwwwwvv", "vwbbbwwvv", "vwwwwwwvv", "vvvvvvvvv", "vvvvvvvvV", "VVVVVVVVV"], grip: [1, 1] } },
  pen: { all: { rows: ["..........k", ".........kk", "........ww.", ".......bb..", "......sb...", ".....sb....", "....sb.....", "...sb......", "..sb.......", ".yb........", "yy........."], grip: [4, 4] } },
  clipboard: { all: { rows: ["...EEE...", "uuueeeuuu", "uwwwwwwwu", "ugwEEEEwu", "uwwwwwwwu", "ugwEEEEwu", "uwwwwwwwu", "uowEEEEwu", "uwwwwwwwu", "uwwwwwwwu", "uuuuuuuuu"], grip: [1, 4] } },
  briefcase: { all: { rows: ["....UUUU....", "....U..U....", "uuuuuuuuuuuu", "uauuuuuuuuau", "uauuuyyuuuau", "UaUUUyyUUUaU", "uauuuuuuuuau", "uauuuuuuuuau", "UUUUUUUUUUUU"], grip: [5.5, 7] } },
  box: { front: { rows: ["BBBBBBwwwBBBBBB", "BBBBBBwwwBBBBBB", "BBBBBBwwwBBBBBB", "ddddddwwwdddddd", "BBBBBBwwwBBBBBB", "BBBBBBBBBBBBRBB", "BBBBBBBBBBBRRRB", "BBBBBBBBBBBBRBB", "BBBBBBBBBBBBRBB", "BBBBBBBBBBBBBBB", "ddddddddddddddd"], grip: [12, 5] }, side: { rows: ["BBBBwwBBBB", "ddddwwdddd", "BBBBwwBBBB", "BBBBBBBBBB", "BBBBBBBBBB", "BBBBBBRBBB", "BBBBBRRRBB", "dddddddddd"], grip: [1, 1] } },
  umbrella: { all: { rows: [".uuuu.", "uu..uu", "u...uu", "....uu", "....uu", "...rrc", "..rrcR", "..rrcR", "..yyyy", "..rrcR", "...rcR", "....c.", "....e.", "....e."], grip: [4, 9] } },
  "umbrella-open": { all: openUmbrella() },
  "watering-can": { all: { rows: CAN, grip: [5, 7] }, working: { front: { rows: POURING, grip: [5, 7] }, side: { rows: POURING, grip: [5, 7] } } },
  broom: { all: { rows: ["yayayayay", "yayayayay", "yayayayay", "yayayayay", ".yayayay.", ".rrrrrrr.", "..RRRRR..", ...straight(16, "...uU....")], grip: [4, 8] } },
  hammer: { front: { rows: [...HAMMER_HEAD, ...straight(6, "....uU....."), ...straight(4, "....rR.....")], grip: [4.5, 2] }, side: { rows: [...straight(4, "....rR....."), "....uU.....", ...HAMMER_HEAD], grip: [4.5, 8] } },
  "fishing-rod": { all: fishingRod() },
  microphone: { all: { rows: [".hhee.", "hehehe", "ehehee", "hehehE", ".eeEE.", ".yyyy.", "..rR..", "..rR..", "..rR..", "..rR.."], grip: [2.5, 2] } },
  guitar: strings(1, "o", "U"), ukulele: strings(0.8, "s", "n"),
  camera: { side: { rows: CAMERA, grip: [2, 1] }, working: { side: { rows: ["..eee.r......Y...", "kkkkkkk...Y..Y..Y", "keekkkkEEE.YYYYY.", "kkkkkkkEslYYYwYYY", "kkkkkkkEEE.YYYYY.", "eeeeeee...Y..Y..Y"], grip: [2, 1] } } },
  trophy: { front: { rows: CUP, grip: [11, 3] }, side: { rows: CUP, grip: [1, 2] } },
  "party-popper": { front: { rows: [...CURLS, ...CONE], grip: [5, 2] }, side: { rows: [...CURLS.slice(2), ...CONE.slice(0, 1), ...CONE.slice(3, 8)], grip: [4, 1] }, working: { front: { rows: FIRED, grip: [9, 2] }, side: { rows: FIRED, grip: [6, 2] } } },
  heart: { side: { rows: [".PPP...PPP.", "PrrrP.PrrrP", "PrwwrPrrrrR", "PrwrrrrrrrR", "PrrrrrrrrrR", ".PrrrrrrrR.", "..PrrrrrR..", "...PrrrR...", "....PrR....", ".....R....."], grip: [2, 4] } },
  gift: { front: { rows: ["...yyy.yyy...", "...y.yyy.y...", "....yyyyy....", "VVVVVyyyVVVVV", "VVVVVyyyVVVVV", "VVVVVyyyVVVVV", ".vvvvyyyvvvv.", ".vvvvyyyvvvv.", ".yyyyyyyyyyy.", ".vvvvyyyvvvv.", ".vvvvyyyvvvv.", ".vvvvyyyvvvv."], grip: [11, 5] }, side: { rows: [".yyy.yyy.", ".y.yyy.y.", "..yyyyy..", "VVVyyyVVV", "VVVyyyVVV", ".vvyyyvv.", ".yyyyyyy.", ".vvyyyvv.", ".vvyyyvv."], grip: [2, 2] } },
  flowers: { all: { rows: ["....rrr....", "...rrrrr...", ".pprryrrYY.", "pppprrrYYYY", "ppyppgYYoYY", "ppppvvvYYYY", ".ppvvyvvYY.", "..gvvvvvg..", "...ccccc...", "...rrrrr...", "...ccccc...", "....ccc...."], grip: [4, 4] } },
  "magnifying-glass": { all: { rows: ["......yyyy.", ".....yllssy", "....yllwlssy", "....ylwwllsy", "....yllwllsy", ".....yslly.", "....uUyyyy.", "...uU......", "..uU.......", ".uU........"], grip: [2, 1] } },
  "magic-wand": { all: { rows: [".......Y...", ".......Y...", "......YYY..", "...YYYYwYYYY", ".....YwYYY.", ".....YYYYY.", "....vYY.YY.", "...vV....Y.", "..vV.......", ".yV........", "yy........."], grip: [2, 2] } },
  fan: { side: { rows: ["....yyyyy....", "..yyrPrPryy..", ".yrPrPrPrPry.", "yrPrPrPrPrPry", ".PrPrPrPrPrP.", "...UrUrUrU...", ".....UUU.....", "......U......"], grip: [6, 1] } },
  megaphone: { side: { rows: ["............w", "..........ooR", "........ooooR", "EEEEooooooowR", "EeeEoOOOOOOwR", "EEEEooooooowR", "...kk...ooooR", "...kk.....ooR", "............w"], grip: [3, 2] } },
} as const satisfies Record<string, Drawings>;

const model = ({ rows, grip: [x, y] }: Drawing): ThingModel => ({ grid: plate(rows, COLOURS), grip: [x + 0.5, (y + 0.5) / 0.75, -2] });
/** The drawings of a thing at rest or at work, as thin models. */
export function drawnThing(id: string, working: boolean): { front?: ThingModel; side?: ThingModel } {
  const known: Drawings | undefined = (THING_DRAWINGS as Record<string, Drawings>)[id];
  if (!known) return {};
  const front = (working && known.working?.front) || known.front || known.all, side = (working && known.working?.side) || known.side || known.all;
  return { ...(front && { front: model(front) }), ...(side && { side: model(side) }) };
}
