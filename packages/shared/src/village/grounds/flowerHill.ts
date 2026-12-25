import type { FloorLook } from "../mapPen.js";
import type { GroundsDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { Land } from "./land.js";

const PATH: FloorLook = ["gravel", "#c9a878"], WAY_M = 1.8;
/** From the outside in, as in the sky. Each colour is one band of flowers. */
const RAINBOW = ["red", "orange", "yellow", "green", "blue", "violet"] as const;
/** Cushions of a band stand this far apart; the bands lie this far apart across and along the garden, closer where it is narrow. */
const CUSHION_STEP_M = 0.88, BAND_M = { across: 1, along: 0.84 } as const;
/** Under the bow there is always room for a seat. */
const UNDER_M = 2.3;
/** The feet of the bow lie at this share of the depth; south of them is the lawn from which one looks at it. */
const FEET = 0.68, NORTH_M = 0.75, SIDE_M = 0.7, SIDE_WAY_M = 2;

/** Six bands of flowers that stand over the lawn like a rainbow, with a cloud at each foot, a pot of gold and a balloon that is ready to go. */
export const FLOWER_HILL: GroundsDesign = {
  id: "hill", name: { en: "Rainbow garden", th: "สวนสายรุ้ง" }, minWidth: 16, minDepth: 9, kind: "place", colour: "#c95f9a",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, fromStreet = land.wayBeyond("north", SIDE_WAY_M / 2) !== null, west = fromStreet ? SIDE_WAY_M : SIDE_M, x = (west + width - SIDE_M) / 2, feet = depth * FEET, reachX = (width - SIDE_M - west) / 2, reachZ = feet - NORTH_M, lawnZ = (feet + depth) / 2 + 0.3;
    const across = Math.min(BAND_M.across, (reachX - UNDER_M) / RAINBOW.length), along = Math.min(BAND_M.along, (reachZ - UNDER_M) / RAINBOW.length), innerX = reachX - across * RAINBOW.length, innerZ = reachZ - along * RAINBOW.length;
    // The way to the seat under the bow comes from the lane, or around the west foot from the street.
    if (fromStreet) { land.path(PATH, SIDE_WAY_M / 2, WAY_M - 0.3, 0, lawnZ + WAY_M / 2); pen.rug(PATH, (x + WAY_M / 2 + SIDE_WAY_M / 2) / 2, lawnZ, x + WAY_M / 2 - SIDE_WAY_M / 2, WAY_M); }
    const lane = land.wayBeyond("south", x, WAY_M), end = lane ?? lawnZ;
    if (fromStreet || lane !== null) pen.rug(PATH, x, (feet - 1 + end) / 2, WAY_M, end - feet + 1);
    land.hill(["grass", "#6fb04a"], x, feet - innerZ * 0.34, innerX * 2, innerZ * 1.32, land.most(0.25)); land.round(["paving"], x, feet - 0.7, Math.min(4.4, innerX * 1.7), 2.6);
    RAINBOW.forEach((colour, i) => bow(pen, `gv-flower-cushion-${colour}`, x, feet, reachX - (i + 0.5) * across, reachZ - (i + 0.5) * along));
    pen.put("gv-bench-swing-cream", x, feet - 1.1);
    for (const side of [-1, 1]) cloud(pen, x + side * (innerX + reachX) / 2, feet + 0.5, reachX - innerX);
    // The gold lies at the east foot. The balloon waits in the corner behind the bow, where it hides no flowers.
    pen.put("gv-pot-of-gold", x + (innerX + reachX) / 2, feet + 1.9); pen.put("gv-picnic-blanket-coral", x + WAY_M / 2 + 1.6, depth - 1.1); pen.put("gv-bench-park-white", x - WAY_M / 2 - 1.4, feet + 1.7, 2);
    land.offer("gv-dog-standing-golden", x + WAY_M / 2 + 0.9, feet + 0.9, 3); land.offer("gv-air-balloon-coral", west + 1.3, 3); land.offer("gv-bench-park-white", width - 1.8, depth - 0.7); land.offer("gv-street-lamp-white", x + WAY_M / 2 + 0.3, depth - 0.5); land.offer("gv-rabbit-white", x - WAY_M / 2 - 1.2, depth - 0.8);
    land.wild(["gv-flowers-daisies-white", "gv-flowers-meadow", "gv-flowers-daisies-yellow"], Math.round((width * depth) / 40));
  },
};

/** Cushions at even distances along the northern half of an ellipse, the first and the last one at its feet. */
function bow(pen: RoomPen, cushion: string, x: number, z: number, radiusX: number, radiusZ: number): void {
  const PIECES = 200, points = Array.from({ length: PIECES + 1 }, (_, i) => { const angle = Math.PI * (1 + i / PIECES); return [x + Math.cos(angle) * radiusX, z + Math.sin(angle) * radiusZ] as const; });
  const lengths = points.slice(1).reduce<number[]>((sum, [px, pz], i) => [...sum, sum[i]! + Math.hypot(px - points[i]![0], pz - points[i]![1])], [0]), whole = lengths[PIECES]!, count = Math.round(whole / CUSHION_STEP_M);
  for (let i = 0; i <= count; i += 1) { const [px, pz] = points[lengths.findIndex((length) => length >= (whole * i) / count - 1e-6)]!; pen.put(cushion, px, pz); }
}
/** White flowers below the foot of the rainbow. */
function cloud(pen: RoomPen, x: number, z: number, width: number): void {
  const count = Math.max(2, Math.floor(width / 0.95));
  for (let i = 0; i < count; i += 1) pen.put("gv-flower-cushion-white", x + (i - (count - 1) / 2) * 0.95, z + (i % 2) * 0.12);
  for (let i = 0; i < count - 1; i += 1) pen.put("gv-flower-cushion-white", x + (i - (count - 2) / 2) * 0.95, z + 0.55);
}
