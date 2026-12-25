import type { PlaceDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { doorGarden, entrance, laden, SIGN_END_M } from "../scenes.js";

const WAY_M = 0.5;
/** The band's stage, a deck that starts a little south of the wall. */
const STAGE = { northZ: 0.15, frontZ: 3.1 } as const;
/** A half this wide has space for more. */
const WIDE_HALF_M = 4.6;

const deck = (pen: RoomPen, colour: string) => pen.rug(["deck", colour], pen.width / 2, (STAGE.northZ + STAGE.frontZ) / 2, pen.width - 0.1, STAGE.frontZ - STAGE.northZ);

/** The band: a small stage with drums and guitars, a piano, Thai instruments and records. */
function band(pen: RoomPen): void {
  const w = pen.width, wide = w > WIDE_HALF_M;
  deck(pen, "#8a4f2c");
  pen.put("gv-drum-kit-coral", w - 1.35, 1.3); pen.put("gv-guitar-electric-mustard", 0.55, 0.6); pen.put("gv-guitar-amp-teal", 0.6, 1.4); pen.put("gv-microphone-stand", 0.75, 2.5);
  pen.hang("gv-neon-music-yellow", 0.75); pen.hang("gv-wall-guitar-teal", w - 0.5); if (wide) { pen.put("gv-speaker-tower-black", 1.6, 0.7); if (w > 5.4) pen.put("gv-stage-keyboard-black", 1.85, 2.2); }
  pen.against("west", "gv-piano-upright-walnut", 4.5); pen.put("gv-piano-bench-walnut", 1.3, 4.5, 3);
  pen.put("gv-rug-braided-coral", w - 1, 5); pen.put("gv-ranat-walnut", w - 1.05, 5); if (wide) pen.put("gv-long-drum-coral", w - 2.6, 5.1);
  pen.against("west", "gv-record-cabinet-walnut", 6.8); pen.put("gv-record-crate-honey", 1.3, 6.6);
  pen.put("gv-rug-round-teal", 2, 7.5); pen.put("gv-beanbag-mustard", 1.55, 8); pen.put("gv-beanbag-coral", 2.7, 7.1); pen.put("gv-lamp-tripod-mustard", 0.55, 8.35);
  pen.hang("gv-poster-vinyl-mustard", 6.8, "west"); pen.hang("gv-acoustic-waves-coral", 2, "west");
}

/** The concert room: a grand piano before a red curtain, a gramophone, and soft seats to listen. */
function concert(pen: RoomPen): void {
  const w = pen.width, wide = w > WIDE_HALF_M;
  deck(pen, "#6b3d2a");
  if (wide) pen.against("north", "gv-stage-curtain-red", w / 2); else pen.hang("gv-curtain-open-coral", w / 2);
  pen.put("gv-piano-grand-black", w - 1.6, 1.75); pen.put("gv-guitar-acoustic-honey", 0.6, 0.95); if (wide) pen.put("gv-long-drum-teal", 1.45, 1.1); pen.put("gv-microphone-stand", 0.85, 2.4);
  pen.rug(["plush", "#7d2f38"], w / 2, 5.1, w - 0.7, 2.6);
  pen.put("gv-sofa-two-mustard", w / 2 + 0.2, 5.4, 2); pen.put("gv-gramophone-cabinet-walnut", 0.6, 4.4); pen.put("gv-peace-lily-white", 0.6, 5.6);
  laden(pen, "west", "gv-record-cabinet-honey", 7.3, []); pen.put("gv-record-crate-honey", 1.4, 6.9); if (wide) pen.put("gv-ranat-dark", 2.9, 7.2);
    pen.hang("gv-poster-vinyl-navy", 7.3, "west"); pen.hang("gv-acoustic-hexagons-mustard", 2, "west");
}

/** Running, lifting and stretching. */
function gym(pen: RoomPen): void {
  const w = pen.width, wide = w > WIDE_HALF_M;
  pen.put("gv-treadmill-coral", 0.6, 1.2); pen.put("gv-treadmill-mustard", 1.75, 1.2); pen.put("gv-punch-bag-coral", w - 0.66, 0.75); if (wide) pen.put("gv-exercise-bike-teal", w - 0.9, 2.3);
  pen.hang("gv-window-strip-white", 1.6);
  pen.rug(["carpet", "#2f4560"], w / 2, 4.2, w - 0.3, 2.3); pen.put("gv-weight-bench-coral", Math.max(1.3, w / 2 - 0.75), 4.1); pen.against("east", "gv-dumbbell-rack-slate", 4.2);
  for (const [i, look] of (wide ? ["teal", "rose", "mustard"] : ["teal", "rose"]).entries()) pen.put(`gv-yoga-mat-${look}`, 0.55 + i * (wide ? 1.25 : 1.05), 7);
  pen.put("gv-yoga-basket", w - 0.5, 6.1); pen.put("gv-exercise-ball-coral", w - 0.7, 7.2); pen.put("gv-kettlebells", Math.max(1.1, w / 2 - 0.75), 5.6); pen.put("gv-water-cooler-sky", w - 0.45, 8.4);
  pen.hang("gv-mirror-tall-white", 6.4, "east"); pen.hang("gv-mirror-tall-white", 7.6, "east"); pen.hang("gv-clock-digital-mint", 4.2, "east");
}

/** The boxing club: a ring in the middle, bags and a bicycle behind it. */
function boxing(pen: RoomPen): void {
  const w = pen.width, wide = w > WIDE_HALF_M;
  pen.put("gv-punch-bag-navy", 0.75, 0.75); pen.put("gv-treadmill-navy", w - 0.65, 1.2); if (wide) pen.put("gv-exercise-bike-coral", 2.35, 0.9); if (w > 5.42) pen.put("gv-treadmill-coral", w - 1.8, 1.2);
  pen.hang("gv-clock-digital-amber", 2.3);
  pen.rug(["carpet", "#26404f"], w / 2, 4.6, w - 0.3, 3.3); pen.put("gv-boxing-ring-coral", wide ? w / 2 - 0.5 : w / 2 - 0.2, 4.5); if (wide) pen.against("east", "gv-dumbbell-rack-teal", 4.3);
  for (const [i, look] of ["navy", "coral"].entries()) pen.put(`gv-yoga-mat-${look}`, 0.6 + i * 1.1, 7.6);
  pen.put("gv-exercise-ball-mustard", w - 0.75, 7); pen.put("gv-kettlebells", w - 0.85, 7.95); pen.put("gv-water-cooler-coral", w - 0.45, 8.6);
  pen.hang("gv-mirror-tall-honey", 6.8, "east"); pen.hang("gv-pennant-team-navy", 4.2, "east");
}

/** Music on wooden boards on one side, sport on blue mats on the other. */
export const MUSIC: PlaceDesign = {
  id: "music", name: { en: "Music and gym", th: "ห้องดนตรีและฟิตเนส" }, kind: "place", colour: "#c4574a", minWidth: 8.4, maxWidth: 12,
  looks: [
    { floor: ["planks", "#bd8650"], wall: ["brick", "#a8503c"], outside: ["brick"] },
    { floor: ["parquet", "#9a6238"], wall: ["wainscot", "#c1822f"], outside: ["siding", "#cf9a4c"] },
  ],
  draw(pen, { doorX, look }) {
    const half = pen.width / 2, west = pen.part("music", 0, 0, half - WAY_M, pen.depth), east = pen.part("gym", half + WAY_M, 0, half - WAY_M, pen.depth);
    pen.rug(["carpet", look === 0 ? "#4b6a8a" : "#3f6a70"], (half + pen.width) / 2, pen.depth / 2, half, pen.depth);
    if (look === 0) { band(west); gym(east); } else { concert(west); boxing(east); }
    // Each board stands on the side of its own half.
    entrance(pen, doorX, "weights", look === 0 ? "coral" : "walnut", "note");
    doorGarden(pen, doorX, [["gv-bush-flowers-yellow"], ["gv-bush-round-red", "gv-bike-rack"], ["gv-flowers-roses-yellow", "gv-flowers-tulips-red"]], SIGN_END_M);
  },
};
