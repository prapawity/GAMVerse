import { toneRgb as tone } from "../../voxelArt/artColour.js";
import { block, PAINT as C, picture, thing, type ThingModel } from "./thing.js";

const BOARD_W = 21, BOARD_H = 15, POLE_H = 26;
/** A board on a stick, its writing on the front in cubes two wide. */
const sign = (colour: number, rows: readonly string[]) => (): ThingModel => {
  const g = block(BOARD_W, POLE_H + BOARD_H, 4), middle = (BOARD_W - 1) / 2, wide = Math.max(...rows.map((row) => row.length));
  g.box(middle - 1, 0, 0, 3, POLE_H, 2, (x) => (x === middle - 1 ? C.wood : C.bark));
  g.softBox(0, POLE_H, 1, BOARD_W, BOARD_H, 2, 2, (x, y) => (x < 2 || y < POLE_H + 2 || x > BOARD_W - 3 || y > POLE_H + BOARD_H - 3 ? tone(colour, 0.8) : colour));
  return { grid: picture(g, Math.round((BOARD_W - wide) / 2), POLE_H + BOARD_H - 1 - Math.floor((BOARD_H - rows.length) / 2), 3, rows, { w: C.white }), grip: [middle + 0.5, 3, 1] };
};
const OK = ["..www...ww..ww", ".wwwww..ww.www", "ww...ww.wwwww.", "ww...ww.wwww..", "ww...ww.wwww..", "ww...ww.wwwww.", ".wwwww..ww.www", "..www...ww..ww"];
const QUESTION = [".wwwww.", "wwwwwww", "ww...ww", ".....ww", "...wwww", "..wwww.", "..ww...", ".......", "..ww...", "..ww..."];
const TICK = [".........ww", "........www", ".......www.", "ww....www..", "www..www...", ".wwwwww....", "..wwww.....", "...ww......"];

export const SIGN_THINGS = [
  thing("sign-ok", "OK sign", "ป้าย OK", "signs", "above", sign(C.blue, OK), { written: true, shows: "front" }),
  thing("sign-question", "Question sign", "ป้ายคำถาม", "signs", "above", sign(C.orange, QUESTION), { written: true, shows: "front" }),
  thing("sign-yes", "Tick sign", "ป้ายเครื่องหมายถูก", "signs", "above", sign(C.leaf, TICK), { written: true, shows: "front" }),
] as const;
