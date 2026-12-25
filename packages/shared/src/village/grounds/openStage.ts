import type { GroundsDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { Land, ring } from "./land.js";
import { parasolTable } from "./seats.js";

const STAGE_RISE_M = 0.5, ROW_RISE_M = 0.28, CURTAIN_M = 4;
/** The curtain is 2.5 m high and stands on the stage: this far from the street it hides nobody who walks there. */
const CURTAIN_Z = 2.4, STAGE_M = { back: 2, deep: 3, apron: 2.9 } as const;
/** The rows are at most this much wider than the ground is deep, so that all of them look at the stage. */
const BOWL_SHARE = 1.46, SIDE_FROM_M = 2.6;
const FLOOR: readonly [look: "paving", colour: string] = ["paving", "#d8c08e"], RIM: readonly [look: "slabs", colour: string] = ["slabs", "#a9794f"], TIER: readonly [look: "slabs", colour: string] = ["slabs", "#cfa673"];
const BENCH_COLOURS = ["coral", "teal", "navy"] as const, CUSHIONS = ["coral", "mustard", "teal", "plum", "rose"] as const;

/** A stage with a night sky and rows of benches that rise around it. */
export const OPEN_STAGE: GroundsDesign = {
  id: "stage", name: { en: "Open-air stage", th: "เวทีกลางแจ้ง" }, minWidth: 16, minDepth: 12, kind: "place", colour: "#8a3f8f",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, x = width / 2, bowlW = Math.min(width - 0.6, depth * BOWL_SHARE), bowlD = depth - 1.4, z = depth / 2 + 0.1, stageW = Math.min(9.4, width * 0.46), cutZ = STAGE_M.back + STAGE_M.deep, front = cutZ + STAGE_M.apron / 2, street = land.wayBeyond("north", x, stageW + 5) ?? 0;
    land.hill(RIM, x, z, bowlW, bowlD, 2 * ROW_RISE_M); land.hill(TIER, x, z - 0.3, bowlW - 3.8, bowlD - 3, ROW_RISE_M); land.hill(FLOOR, x, z - 0.6, bowlW - 7.4, bowlD - 6, 0);
    // The ground around the stage, with a way that comes in on both sides of it.
    land.hill(["grass"], x, cutZ / 2, width, cutZ, 0, "square"); pen.rug(FLOOR, x, (street + cutZ + 0.4) / 2, stageW + 5, cutZ + 0.4 - street);
    land.path(FLOOR, x, 2.4, depth - 1.6, depth); land.steps("north", x, z + bowlD / 2 - 0.4, 2.4, 1.6, 2 * ROW_RISE_M);
    stage(land, x, stageW, front);
    // Cushions in front, then benches on the two rows.
    const wide = bowlW > 20;
    ring(wide ? 8 : 6, x, z - 0.8, (bowlW - 7.4) / 2 - 0.9, (bowlD - 6) / 2 - 0.7, (px, pz, i) => { if (pz > front + 0.6 || Math.abs(px - x) > stageW * 0.35 + 0.6) land.offer(`gv-floor-cushion-${CUSHIONS[i % CUSHIONS.length]!}`, px, pz, 2); }, 0.04, 0.42);
    ring(wide ? 9 : 7, x, z - 0.3, bowlW / 2 - 2.6, bowlD / 2 - 2.2, (px, pz, i, turn) => { if (Math.abs(px - x) > 1.9 && pz > cutZ + 0.8) pen.put(`gv-picnic-bench-${["white", "honey"][i % 2]!}`, px, pz, turn); }, 0.03, 0.44);
    ring(wide ? 11 : 9, x, z, bowlW / 2 - 0.95, bowlD / 2 - 0.8, (px, pz, i, turn) => { if (Math.abs(px - x) > 2 && pz > cutZ + 0.8) land.offer(`gv-bench-park-${BENCH_COLOURS[i % BENCH_COLOURS.length]!}`, px, pz, turn); }, 0.02, 0.46);
    pen.put("gv-ticket-booth-coral", 1.2, depth - 1.3); pen.put("gv-cafe-popcorn-cart-tomato", width - 1.1, depth - 1.2);
    breakCorners(land, x - bowlW / 2);
    pen.put("gv-tree-round-deep", 1.3, 2.4); pen.put("gv-tree-maple-red", width - 1.5, 2.4); land.offer("gv-bush-flowers-pink", 1.2, 4.1); land.offer("gv-bush-flowers-violet", width - 1.2, 4.1);
    land.wild(["gv-flowers-tulips-red", "gv-flowers-daisies-white", "gv-flowers-lavender"], 10);
  },
};

function stage(land: Land, x: number, width: number, front: number): void {
  const { pen } = land, middle = STAGE_M.back + STAGE_M.deep / 2, boards: readonly [look: "deck", colour: string] = ["deck", "#8f5230"];
  land.round(FLOOR, x, front, width + 3, 3.6);
  land.hill(boards, x, STAGE_M.back + STAGE_M.deep - 0.2, width * 0.7, 2 * (front - STAGE_M.back - STAGE_M.deep) + 0.4, STAGE_RISE_M); land.hill(boards, x, middle, width, STAGE_M.deep, STAGE_RISE_M, "square");
  land.steps("east", x - width / 2 - 0.5, middle + 0.4, 1, 1.4, STAGE_RISE_M); land.steps("west", x + width / 2 + 0.5, middle + 0.4, 1, 1.4, STAGE_RISE_M);
  const curtains = Math.floor(width / CURTAIN_M);
  for (let i = 0; i < curtains; i += 1) pen.put("gv-stage-curtain-open-red", x + (i - (curtains - 1) / 2) * CURTAIN_M, CURTAIN_Z);
  band(pen, x, width);
  for (const side of [-1, 1]) { pen.put("gv-speaker-tower-plum", x + side * (width / 2 + 0.6), front - 0.6); pen.put("gv-bunting-poles-mixed", x + side * (width / 2 + 2.9), 3.2); }
}
/** The band can begin at once: piano, drums, keyboard and a singer in front. */
function band(pen: RoomPen, x: number, width: number): void {
  pen.put("gv-piano-upright-walnut", x - width / 2 + 1.3, 3.45); pen.put("gv-drum-kit-coral", x, 3.8); pen.put("gv-stage-keyboard-teal", x + width / 2 - 1.3, 3.6);
  pen.put("gv-guitar-amp-teal", x - 1.9, 4.9); pen.put("gv-microphone-stand", x, 5.4); pen.put("gv-guitar-electric-mustard", x + 1.7, 4.9);
}
/** Beside the rows, on wide ground: something to eat and drink in the break. */
function breakCorners(land: Land, free: number): void {
  if (free < SIDE_FROM_M) return;
  const { pen } = land, west = free / 2 + 0.1, east = pen.width - west, z = pen.depth * 0.45;
  land.round(FLOOR, west, z + 1.2, free, 6.4); land.round(FLOOR, east, z + 1.2, free, 6.4);
  pen.put("gv-juice-stand-mustard", west, z - 0.6); pen.put("gv-cart-street-food-coral", east, z - 0.6); parasolTable(pen, west, z + 2.8, "navy"); parasolTable(pen, east, z + 2.8, "mustard");
}
