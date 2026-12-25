import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtFinish, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { rgb, tone, wood } from "../materials.js";
import { colourFinish } from "./wallsCommon.js";
import { Painting, rowsToCubes } from "./wallsPainting.js";

// What stands and lies at the door of a shared room: a board with one big picture, and a calm mat in the same colour.

/** Deep colours, on which a cream picture has at least 4.5 : 1. */
const DOOR_COLOURS = [
  colourFinish("teal", "teal", "เขียวน้ำทะเล", "#1f6d66"), colourFinish("coral", "red", "แดง", "#ad3a2c"), colourFinish("navy", "navy", "กรมท่า", "#2f4188"),
  colourFinish("moss", "green", "เขียว", "#47702f"), colourFinish("plum", "plum", "ม่วงพลัม", "#643b92"), colourFinish("walnut", "brown", "น้ำตาล", "#7a4522"),
] as const satisfies readonly (ArtFinish & { colour: Rgb })[];
const PICTURE = rgb("#fff3d6"), GOLD = rgb("#ffcf4d"), FRAME = rgb("#5a2f12"), ROOF = rgb("#a9683a");

/** Pictures in screen rows, 19 wide: # cream, o gold, a dot stays in the colour of the board. */
const SIGNS: readonly { id: string; name: LocalText; search: readonly string[]; rows: readonly string[] }[] = [
  { id: "cup", name: { en: "Door sign, coffee", th: "ป้ายหน้าห้อง กาแฟ" }, search: ["coffee", "cafe", "กาแฟ"], rows: [
    "     oo   oo       ", "    oo   oo        ", "     oo   oo       ", "                   ", " #############     ", " ################  ", " ############# ### ", " #############  ## ", " ############# ### ", " ################  ", "  ###########      ", "   #########       ", "                   ", "################   ", " ##############    "] },
  { id: "book", name: { en: "Door sign, book", th: "ป้ายหน้าห้อง หนังสือ" }, search: ["library", "reading", "ห้องสมุด"], rows: [
    "  ######   ######  ", " ######## ######## ", "###################", "##oooo###.###oooo##", "#########.#########", "##oooo###.###oooo##", "#########.#########", "##oooo###.###oooo##", "#########.#########", "#########.#########", "#########.#########", " ######## ######## ", "        ###        "] },
  { id: "toilet", name: { en: "Door sign, toilet", th: "ป้ายหน้าห้อง ห้องน้ำ" }, search: ["wc", "restroom", "สุขา"], rows: [
    "  ###    #    ###  ", " #####   #   ##### ", " #####   #   ##### ", "  ###    #    ###  ", "         #         ", " #####   #    ###  ", "#######  #   ##### ", "# ### #  #   ##### ", "# ### #  #  #######", "# ### #  #  #######", "  ###    #    ###  ", "  # #    #    # #  ", "  # #    #    # #  ", "  # #    #    # #  "] },
  { id: "note", name: { en: "Door sign, music", th: "ป้ายหน้าห้อง ดนตรี" }, search: ["music", "ดนตรี"], rows: [
    "      ############ ", "      ############ ", "      ############ ", "      ###      ### ", "      ###      ### ", "      ###      ### ", "      ###      ### ", "      ###      ### ", "  #######  ####### ", " ######## ######## ", " ######## ######## ", " ######## ######## ", "  ######   ######  "] },
  { id: "table", name: { en: "Door sign, meeting", th: "ป้ายหน้าห้อง ประชุม" }, search: ["meeting", "ประชุม"], rows: [
    "       ooooo       ", "      ooooooo      ", "       ooooo       ", "  ###   oo    ###  ", " #####  o    ##### ", " #####       ##### ", "  ###         ###  ", "                   ", " #####       ##### ", "#######     #######", "#######     #######", "                   ", "###################", "###################", "  ###         ###  "] },
  { id: "letter", name: { en: "Door sign, letter", th: "ป้ายหน้าห้อง จดหมาย" }, search: ["post", "mail", "ไปรษณีย์"], rows: [
    "###################", "#.###############.#", "##.#############.##", "###.###########.###", "####..#######..####", "######..###..######", "########...########", "###################", "########ooo########", "#######ooooo#######", "#######ooooo#######", "########ooo########", "###################"] },
  { id: "talk", name: { en: "Door sign, private talk", th: "ป้ายหน้าห้อง คุยส่วนตัว" }, search: ["talk", "chat", "คุย"], rows: [
    " ###########       ", "#############      ", "#############      ", "##..##..##.##      ", "#############      ", "############# oooo ", " ########### oooooo", "   ###    ooooooooo", "   ##     ooooooooo", "   #      ooooooooo", "           ooooooo ", "              ooo  ", "               oo  "] },
  { id: "sofa", name: { en: "Door sign, rest", th: "ป้ายหน้าห้อง พักผ่อน" }, search: ["lounge", "sofa", "นั่งเล่น"], rows: [
    "   #############   ", "  ###############  ", "  ###############  ", "  ###############  ", " .###############. ", "###.###########.###", "###.oooooo.oooo.###", "###.oooooo.oooo.###", "###################", "###################", "###################", "  ###         ###  ", "  ###         ###  "] },
  { id: "dice", name: { en: "Door sign, games", th: "ป้ายหน้าห้อง เกม" }, search: ["game", "play", "เกม"], rows: [
    " ###########       ", "#############      ", "##..#####..##      ", "##..#####..##      ", "#############      ", "#####...##### oooo ", "#####...#####oooooo", "#############oo..oo", "##..#####..##oo..oo", "##..#####..##oooooo", "#############oooooo", " ########### oooooo", "              oooo "] },
  { id: "stage", name: { en: "Door sign, talks and shows", th: "ป้ายหน้าห้อง เวที" }, search: ["hall", "stage", "speech", "หอประชุม"], rows: [
    "        ooo        ", "       ooooo       ", "       ooooo       ", "        ooo        ", "                   ", "      ooooooo      ", "     ooooooooo     ", "    ###########    ", "      #######      ", "      #######      ", "                   ", " ###    ###    ### ", "#####  #####  #####", "#####  #####  #####", " ###    ###    ### "] },
  { id: "weights", name: { en: "Door sign, sport", th: "ป้ายหน้าห้อง ออกกำลังกาย" }, search: ["gym", "sport", "ฟิตเนส"], rows: [
    "  ###         ###  ", "  ###         ###  ", "#####         #####", "#####         #####", "#####ooooooooo#####", "#####ooooooooo#####", "#####ooooooooo#####", "#####         #####", "#####         #####", "  ###         ###  ", "  ###         ###  "] },
];

const BOARD = { w: 32, h: 39, d: 7, foot: 6, frame: 3 } as const;
/** A board on two posts, under a small roof that keeps the rain off. */
function doorSign(colour: Rgb, rows: readonly string[]): ArtGrid {
  const { w, h, d, foot, frame } = BOARD, tall = h - foot - 2, face = new Painting(w, tall, foot), grid = new ArtGrid(w, h, d, 0.9);
  for (const x of [3, w - 7]) grid.box(x, 0, 2, 4, foot + 2, 4, wood(FRAME, 6, "y")).box(x - 1, 0, 1, 6, 2, 6, tone(FRAME, 0.7));
  face.fill((x, y) => { const edge = Math.min(x, y, w - 1 - x, tall - 1 - y); return edge < frame ? (edge === frame - 1 ? tone(FRAME, 0.7) : tone(FRAME, 1.25)) : colour; }).stamp(Math.round((w - rows[0]!.length) / 2), Math.round((tall - rowsToCubes(rows.length)) / 2), rows, { "#": PICTURE, o: GOLD });
  grid.box(0, foot, 2, w, tall, 4, (_x, _y, z, u, v) => (z === 5 ? face.at(u, v) : z === 2 ? (Math.min(u, v, w - 1 - u, tall - 1 - v) < frame ? tone(FRAME, 1.25) : colour) : tone(FRAME, 1.1)));
  return grid.box(0, h - 2, 2, w, 2, d - 2, ROOF);
}

const MAT = { w: 54, d: 27 } as const;
/** A plain mat: a border, broad woven bands, nothing to read. */
const plainMat = (colour: Rgb) => new ArtGrid(MAT.w, 1, MAT.d).roundTop(0, 0, 0, MAT.w, 1, MAT.d, 2, (x, _y, z) => {
  const edge = Math.min(x, z, MAT.w - 1 - x, MAT.d - 1 - z);
  return edge < 2 ? tone(colour, 0.72) : edge < 4 ? tone(colour, 1.55) : Math.floor((z - 4) / 4) % 2 ? tone(colour, 1.12) : colour;
});

export const VILLAGE_SIGN_MODELS: readonly ArtModelDef[] = [
  ...SIGNS.flatMap(({ id, name, search, rows }) => inFinishes(DOOR_COLOURS, (finish) => ({ model: `door-sign-${id}`, name, category: "outdoor", search: ["sign", "door", "ป้าย", ...search], size: [BOARD.w, BOARD.h, BOARD.d], solid: true, build: () => doorSign(finish.colour, rows) }))),
  ...inFinishes(DOOR_COLOURS, (finish) => ({ model: "doormat-plain", name: { en: "Plain doormat", th: "พรมเช็ดเท้าเรียบ" }, category: "rugs", search: ["mat", "door", "พรม"], size: [MAT.w, 1, MAT.d], flat: true, build: () => plainMat(finish.colour) })),
];
