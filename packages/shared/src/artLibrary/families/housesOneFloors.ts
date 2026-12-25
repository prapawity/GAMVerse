import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtFinish, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, PAPER, TEAL, rgb, tone } from "../materials.js";
import { ASTER, bloomAt, BRASS_LIGHT, DEEP, lyingPicture, SUNFLOWER, type SunflowerLook } from "./housesOneParts.js";
import { Painting } from "./wallsPainting.js";

// Round pictures of 2 m on the floor of a team house: the sign of the house again, where people walk past every day.

const SIZE = 64, R = SIZE / 2;
/** The colour at a place, counted from the middle of the picture; `r` is the distance from it. */
type Disc = (dx: number, dy: number, r: number) => Rgb;
const round = (draw: Disc): ArtGrid => { const sheet = new Painting(SIZE, SIZE); sheet.where((x, y) => Math.hypot(x + 0.5 - R, y + 0.5 - R) <= R, (x, y) => { const dx = x + 0.5 - R, dy = y + 0.5 - R; return draw(dx, dy, Math.hypot(dx, dy)); }); return lyingPicture(new ArtGrid(SIZE, 1, SIZE), sheet); };
/** How far a direction lies from the middle of one of `count` equal parts of a circle: 0 in its middle, 1 at its ends. */
const spoke = (dx: number, dy: number, count: number) => Math.abs(((((Math.atan2(dy, dx) / (2 * Math.PI)) + 1) * count) % 1) - 0.5) * 2;

const bloom = (ground: Rgb, look: SunflowerLook): Disc => (dx, dy, r) => (r > R - 3 ? look.petal : r > R - 5 ? tone(ground, 0.7) : bloomAt(dx, dy, R - 6, look) ?? ground);
/** A gear with ten teeth. */
const gear = (ground: Rgb, metal: Rgb): Disc => (dx, dy, r) => (r > R - 3 ? metal : r > R - 5 ? tone(ground, 0.7) : r < 6 ? ground : r < 9 ? tone(metal, 0.7) : r < 18 || (r < 24 && spoke(dx, dy, 10) < 0.52) ? (r > 13 && r < 14.5 ? tone(metal, 0.72) : metal) : ground);
/** A slice of an old tree with its rings, and two cracks from drying. */
const treeRings = (bark: Rgb, wood: Rgb): Disc => (dx, dy, r) => { const wavy = r + Math.sin(Math.atan2(dy, dx) * 5) * 0.9; return r > R - 4 ? bark : r > R - 6 ? tone(bark, 1.5) : (Math.abs(dy - dx * 0.3) < 0.9 && dx > 9) || (Math.abs(dx + dy * 0.4) < 0.9 && dy > 14) ? tone(wood, 0.55) : wavy % 5 < 1.4 ? tone(wood, 0.72) : wood; };
/** The sun with its rays and three planets on a ring. */
const sun = (night: Rgb): Disc => (dx, dy, r) => {
  for (const [x, y, size, colour] of [[-17, 14, 4, CORAL.colour], [21, 6, 3.4, TEAL.colour], [-3, -22, 3, PAPER]] as const) if (Math.hypot(dx - x, dy - y) < size) return colour;
  return r > R - 3 ? BRASS_LIGHT : r > R - 5 ? tone(night, 0.7) : r < 8 ? BRASS_LIGHT : r < 9.4 ? rgb("#f0a01c") : r < 15 && spoke(dx, dy, 8) < 0.62 - (r - 9) * 0.09 ? BRASS_LIGHT : Math.abs(r - 22) < 0.8 ? tone(night, 1.7) : night;
};
/** A lotus from above: three rings of pointed petals. */
const lotus = (ground: Rgb, cloth: Rgb): Disc => (dx, dy, r) => {
  if (r > R - 4) return cloth;
  if (r > R - 6) return BRASS_LIGHT;
  if (r < 4.5) return BRASS_LIGHT;
  for (const [reach, turn, colour] of [[12, 0, "#ffe3ea"], [18, Math.PI / 8, "#f7a8bd"], [24, 0, "#e27896"]] as const) { const angle = Math.atan2(dy, dx) + turn, part = spoke(Math.cos(angle), Math.sin(angle), 8), edge = reach * (1 - 0.42 * part ** 1.6); if (r < edge) return r > edge - 1.4 ? tone(rgb(colour), 0.74) : rgb(colour); }
  return ground;
};
/** A record with its label; the light lies on it in two sectors. */
const record = (label: Rgb): Disc => (dx, dy, r) => (r < 2 ? PAPER : r < 11 ? (r > 5 && r < 6.2 ? tone(label, 1.5) : label) : r > R - 2 ? rgb("#4a4158") : r % 4 < 1 ? rgb("#4a4158") : spoke(dx, dy, 2) < 0.24 ? rgb("#5e5470") : rgb("#28212f"));

type Kind = { id: string; name: LocalText; search: readonly string[]; looks: readonly (readonly [finish: ArtFinish, draw: Disc])[] };
const KINDS: readonly Kind[] = [
  { id: "sunflower", name: { en: "Round carpet with one big flower", th: "พรมกลมดอกไม้ใหญ่" }, search: ["flower", "ทานตะวัน"], looks: [[DEEP.gold, bloom(rgb("#2f6b46"), SUNFLOWER)], [DEEP.violet, bloom(rgb("#4a2f86"), ASTER)]] },
  { id: "gear", name: { en: "Round floor picture with a gear", th: "ลายพื้นวงกลมรูปเฟือง" }, search: ["workshop", "เฟือง"], looks: [[DEEP.gold, gear(rgb("#5b606d"), rgb("#ffc93c"))], [DEEP.orange, gear(rgb("#8d857b"), rgb("#ffd9a8"))]] },
  { id: "tree-rings", name: { en: "Round carpet like a slice of a tree", th: "พรมกลมลายวงปีไม้" }, search: ["wood", "forest", "ไม้"], looks: [[DEEP.green, treeRings(rgb("#6b4426"), rgb("#e2b577"))], [DEEP.orange, treeRings(rgb("#8a3f1c"), rgb("#f0c98a"))]] },
  { id: "sun", name: { en: "Round carpet with the sun and planets", th: "พรมกลมลายดวงอาทิตย์กับดาวเคราะห์" }, search: ["planet", "star", "ดาว"], looks: [[DEEP.navy, sun(rgb("#22307a"))], [DEEP.petrol, sun(rgb("#174751"))]] },
  { id: "lotus", name: { en: "Round mat with a lotus", th: "เสื่อกลมลายดอกบัว" }, search: ["mat", "thai", "บัว"], looks: [[DEEP.red, lotus(rgb("#d9b978"), DEEP.red.colour)], [DEEP.green, lotus(rgb("#a9b56a"), rgb("#2b5f5a"))]] },
  { id: "record", name: { en: "Round carpet like a record", th: "พรมกลมลายแผ่นเสียง" }, search: ["music", "vinyl", "แผ่นเสียง"], looks: [[DEEP.berry, record(rgb("#e0487a"))], [DEEP.green, record(rgb("#e8a51c"))]] },
];
export const HOUSES_ONE_FLOORS: readonly ArtModelDef[] = KINDS.flatMap(({ id, name, search, looks }) => looks.flatMap(([finish, draw]) => inFinishes([finish], () => ({ model: `floor-${id}`, name, category: "rugs", search: ["round", "carpet", "กลม", "พรม", ...search], size: [SIZE, 1, SIZE], flat: true, build: () => round(draw) }))));
