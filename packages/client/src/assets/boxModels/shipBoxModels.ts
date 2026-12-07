import type { ShipProp } from "@gammyverse/shared";

// Box models for the spaceship prop set, built from each prop's kind, real size and three colours (main, second,
// accent). Same conventions as boxModels.ts: [x, bottom y, z, width, height, depth, colour]; +z is a prop's front, and
// seats face -z, so their backrest is at +z.
/** The optional eighth value is a voxel animation channel (VOXEL_ANIM in shared). */
export type Box = readonly [x: number, y: number, z: number, w: number, h: number, d: number, color: string, anim?: number];

const DARK = "#2b2f36";
const LINEN = "#f4f1ea", PILLOW = "#ffffff";
/** Amber readout lines on screens, beside the accent colour. */
const AMBER_TEXT = "#f4c95d";

/** The prop colour that reads most as foliage (most green), so a palm listed as [wood, green, amber] gets green leaves. */
export function foliage(colors: readonly string[]) {
  const greenness = (hex: string) => { const v = Number.parseInt(hex.slice(1, 7), 16); return ((v >> 8) & 255) - Math.max((v >> 16) & 255, v & 255) / 1.2; };
  return [...colors].sort((a, b) => greenness(b) - greenness(a))[0]!;
}

/** Lightens (factor > 1) or darkens (factor < 1) a #rrggbb colour, for cushions, trims and inset panels. */
export function tint(hex: string, factor: number) {
  const value = Number.parseInt(hex.slice(1, 7), 16);
  const channel = (shift: number) => Math.max(0, Math.min(255, Math.round(((value >> shift) & 255) * factor)));
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, "0")).join("")}`;
}

/** Builds the boxes for a ship prop, squeezed horizontally so fixed-size details (legs, trims) never overhang tiny tabletop props. */
export function shipPropBoxes(prop: ShipProp): Box[] {
  const boxes = kindBoxes(prop);
  const extent = (axis: 0 | 2, size: 3 | 5) => Math.max(...boxes.map((box) => Math.abs(box[axis]) + box[size] / 2)) * 2;
  const sx = Math.min(1, prop.widthM / extent(0, 3)), sz = Math.min(1, prop.depthM / extent(2, 5));
  return sx === 1 && sz === 1 ? boxes : boxes.map(([x, y, z, w, h, d, color]) => [x * sx, y, z * sz, w * sx, h, d * sz, color]);
}

function kindBoxes(prop: ShipProp): Box[] {
  const { widthM: w, depthM: d, heightM: h } = prop;
  const [main, second, accent] = prop.colors;
  const hw = w / 2, hd = d / 2;
  const legs = (lw: number, lh: number, color: string, inset = 0.06): Box[] => [[-hw + inset, 0, -hd + inset, lw, lh, lw, color], [hw - inset, 0, -hd + inset, lw, lh, lw, color], [-hw + inset, 0, hd - inset, lw, lh, lw, color], [hw - inset, 0, hd - inset, lw, lh, lw, color]];
  // Seen from above, the top is most of what shows: give storage and machines an inset top panel and a trim line.
  const topInset = (y: number, color = tint(main, 1.12)): Box[] => [[0, y, 0, w * 0.84, 0.012, d * 0.8, color], [0, y, -hd + d * 0.12, w * 0.84, 0.014, 0.03, accent]];
  const handle = (x: number, y: number, tall: number): Box => [x, y, hd + 0.015, 0.04, tall, 0.03, DARK];
  // A round column built from three overlapping boxes (a stepped octagon), so drums, stools and tubs read round from
  // above instead of as squares (E3).
  const round = (x: number, y: number, z: number, rw: number, rh: number, rd: number, color: string): Box[] => [
    [x, y, z, rw, rh, rd * 0.62, color], [x, y, z, rw * 0.62, rh, rd, color], [x, y, z, rw * 0.86, rh, rd * 0.86, color],
  ];
  switch (prop.kind) {
    case "bed": {
      // Headboard at -z, blanket over the front of the mattress, one pillow per sleeper.
      const pillows = w > 1.3 ? [-w * 0.22, w * 0.22] : [0];
      const blanketD = d * 0.6, blanketZ = hd - 0.03 - blanketD / 2;
      return [
        [0, 0, 0, w * 0.96, 0.06, d * 0.96, DARK], [0, 0.06, 0, w, h * 0.22, d, main],
        [0, 0.06 + h * 0.22, 0.02, w * 0.94, h * 0.2, d * 0.92, LINEN],
        [0, 0.06 + h * 0.42, blanketZ, w * 0.97, 0.05, blanketD, second],
        [0, 0.11 + h * 0.42, blanketZ - blanketD / 2 + 0.07, w * 0.97, 0.025, 0.14, tint(second, 1.3)],
        ...pillows.map((x): Box => [x, 0.06 + h * 0.42, -hd + 0.3, Math.min(w * 0.4, 0.62), 0.1, 0.34, PILLOW]),
        [0, 0, -hd + 0.05, w, h, 0.1, main], [0, h * 0.32, -hd + 0.105, w * 0.82, h * 0.52, 0.01, tint(main, 0.86)],
        [0, h * 0.9, -hd + 0.106, w * 0.6, 0.03, 0.01, accent], [0, 0, hd - 0.03, w, h * 0.45, 0.06, main],
      ];
    }
    case "cabinet": {
      const doors = w > 0.8 ? 2 : 1, doorW = (w - 0.06) / doors;
      return [
        [0, 0.04, 0, w, h * 0.92, d, main], [0, 0, 0, w * 0.94, 0.04, d * 0.9, DARK], [0, h * 0.96, 0, w, h * 0.04, d, second],
        ...Array.from({ length: doors }, (_, i): Box => [-hw + 0.03 + doorW * (i + 0.5), h * 0.1, hd, doorW - 0.03, h * 0.78, 0.012, tint(main, 0.88)]),
        ...Array.from({ length: doors }, (_, i) => handle(-hw + 0.03 + doorW * (i + 0.5) + (i ? -1 : 1) * doorW * 0.32, h * 0.5, h * 0.18)),
        ...topInset(h),
      ];
    }
    case "wardrobe": return [
      [0, 0, 0, w, h, d, main], [-w * 0.25, 0.06, hd, w * 0.47, h * 0.9, 0.012, tint(main, 0.88)], [w * 0.25, 0.06, hd, w * 0.47, h * 0.9, 0.012, tint(main, 0.88)],
      handle(-0.05, h * 0.45, h * 0.2), handle(0.05, h * 0.45, h * 0.2), [0, h * 0.9, hd + 0.014, w * 0.8, 0.03, 0.01, accent], ...topInset(h),
    ];
    case "desk": {
      // Side panels, a drawer pedestal, a monitor and keyboard; the user sits at +z.
      const top = h * 0.62;
      return [
        [0, top, 0, w, 0.05, d, main], [0, top - 0.02, hd - 0.01, w, 0.02, 0.02, accent],
        [-hw + 0.03, 0, 0, 0.06, top, d * 0.9, second], [hw - 0.03, 0, 0, 0.06, top, d * 0.9, second],
        [hw - 0.06 - w * 0.13, 0, 0, w * 0.26, top - 0.02, d * 0.8, tint(second, 1.12)],
        ...[0.2, 0.5].map((t): Box => [hw - 0.06 - w * 0.13, top * t, d * 0.4 + 0.005, w * 0.18, 0.02, 0.01, accent]),
        [0, 0, -hd + 0.06, w * 0.8, top * 0.6, 0.02, tint(second, 0.9)],
        [0, top + 0.05, -hd + 0.14, 0.12, 0.03, 0.1, DARK], [0, top + 0.08, -hd + 0.14, 0.04, h * 0.12, 0.04, DARK],
        [0, top + 0.08 + h * 0.1, -hd + 0.14, w * 0.42, h * 0.27, 0.04, DARK], [0, top + 0.1 + h * 0.1, -hd + 0.162, w * 0.38, h * 0.22, 0.01, accent],
        [0, top + 0.05, 0.02, w * 0.3, 0.02, 0.13, DARK], [-w * 0.3, top + 0.05, 0.05, 0.08, 0.1, 0.08, PILLOW],
      ];
    }
    case "table": return [
      // Top with a contrasting border band and a centre runner, so a white table still reads from above.
      [0, h - 0.06, 0, w, 0.06, d, second], [0, h - 0.06, 0, w - 0.08, 0.065, d - 0.08, main],
      [0, h - 0.06, 0, w * 0.6, 0.068, d * 0.3, tint(accent, 1)], [0, h - 0.06, 0, w * 0.56, 0.07, d * 0.24, main],
      ...legs(0.07, h - 0.06, second, 0.1), [0, h * 0.2, 0, w - 0.24, 0.04, 0.04, second],
    ];
    case "round-table": return [
      [0, h - 0.05, 0, w, 0.05, d * 0.7, second], [0, h - 0.05, 0, w * 0.7, 0.05, d, second], [0, h - 0.05, 0, w * 0.87, 0.05, d * 0.87, second],
      [0, h - 0.05, 0, w * 0.62, 0.055, d * 0.8, main], [0, h - 0.05, 0, w * 0.8, 0.055, d * 0.62, main], [0, h - 0.05, 0, w * 0.74, 0.055, d * 0.74, main],
      [0, h - 0.05, 0, w * 0.3, 0.06, d * 0.3, accent],
      [0, 0.04, 0, w * 0.12, h - 0.09, d * 0.12, second], [0, 0, 0, w * 0.5, 0.04, d * 0.5, second],
    ];
    case "chair": return [
      [0, 0, 0, w * 0.8, 0.04, 0.08, second], [0, 0, 0, 0.08, 0.04, d * 0.8, second], [0, 0.04, 0, 0.06, h * 0.4, 0.06, second],
      [0, h * 0.44, -0.02, w, 0.07, d * 0.9, main], [0, h * 0.51, -0.04, w * 0.86, 0.025, d * 0.74, tint(main, 1.15)],
      // A curved backrest: a taller middle panel with lower wings angled forward, so the top edge arcs (E3).
      [0, h * 0.51, hd - 0.05, w * 0.56, h * 0.49, 0.08, main], [0, h * 0.58, hd - 0.095, w * 0.46, h * 0.36, 0.01, tint(main, 1.15)],
      [-w * 0.37, h * 0.51, hd - 0.09, w * 0.22, h * 0.4, 0.08, main], [w * 0.37, h * 0.51, hd - 0.09, w * 0.22, h * 0.4, 0.08, main],
      [0, h * 0.55, hd - 0.005, w * 0.8, h * 0.4, 0.01, accent],
      [-hw + 0.03, h * 0.51, -0.02, 0.05, h * 0.16, d * 0.6, second], [hw - 0.03, h * 0.51, -0.02, 0.05, h * 0.16, d * 0.6, second],
    ];
    case "armchair": return [
      [0, 0.05, 0, w, h * 0.4, d, main], [0, 0.05 + h * 0.4, -0.04, w * 0.68, h * 0.12, d * 0.78, tint(main, 1.15)],
      [0, 0.05 + h * 0.4, hd - 0.1, w, h * 0.55 - 0.05, 0.2, main], [0, h * 0.5, hd - 0.21, w * 0.6, h * 0.36, 0.08, tint(main, 1.15)],
      [-hw + 0.08, 0.05 + h * 0.4, 0, 0.16, h * 0.22, d, main], [hw - 0.08, 0.05 + h * 0.4, 0, 0.16, h * 0.22, d, main],
      [-hw + 0.08, 0.05 + h * 0.62, 0, 0.16, 0.02, d, tint(main, 1.2)], [hw - 0.08, 0.05 + h * 0.62, 0, 0.16, 0.02, d, tint(main, 1.2)],
      [-w * 0.2, 0.05 + h * 0.52, hd - 0.28, w * 0.22, h * 0.2, 0.08, second], ...legs(0.06, 0.05, accent),
    ];
    case "sofa": {
      // Base, one seat and back cushion per place, padded arms with lighter tops and a throw pillow at each end.
      const seats = Math.max(2, Math.round(w / 0.7));
      const seatW = (w - 0.32) / seats;
      const at = (i: number) => -hw + 0.16 + seatW * (i + 0.5);
      return [
        [0, 0.05, 0, w, h * 0.35, d, main],
        ...Array.from({ length: seats }, (_, i): Box => [at(i), 0.05 + h * 0.35, -0.06, seatW - 0.03, h * 0.14, d * 0.68, tint(main, 1.15)]),
        [0, 0.05 + h * 0.35, hd - 0.12, w - 0.32, h * 0.6, 0.24, main],
        ...Array.from({ length: seats }, (_, i): Box => [at(i), h * 0.5, hd - 0.27, seatW - 0.05, h * 0.36, 0.1, tint(main, 1.1)]),
        // Rolled arms: a body plus a round cap at the front end, lighter on top (E3).
        ...[-1, 1].flatMap((side): Box[] => [
          [side * (hw - 0.08), 0.05, -0.08, 0.16, h * 0.6, d - 0.16, main],
          ...round(side * (hw - 0.08), 0.05, -hd + 0.09, 0.17, h * 0.62, 0.18, main),
          [side * (hw - 0.08), 0.05 + h * 0.6, -0.08, 0.14, 0.02, d - 0.2, tint(main, 1.2)],
        ]),
        [at(0), 0.05 + h * 0.49, hd - 0.36, seatW * 0.45, h * 0.24, 0.08, second], [at(seats - 1), 0.05 + h * 0.49, hd - 0.36, seatW * 0.45, h * 0.24, 0.08, accent],
        ...legs(0.06, 0.05, DARK),
      ];
    }
    case "stool": return [...round(0, 0, 0, w * 0.6, 0.04, d * 0.6, accent), [0, 0.04, 0, 0.06, h - 0.1, 0.06, main], ...round(0, h - 0.08, 0, w, 0.08, d, second), ...round(0, h, 0, w * 0.7, 0.012, d * 0.7, tint(second, 1.15))];
    case "bench": return [
      ...[-0.3, 0, 0.3].map((t): Box => [0, h * 0.86, t * d, w, h * 0.12, d * 0.26, second]),
      [0, h * 0.8, 0, w * 0.96, h * 0.06, d * 0.9, tint(second, 0.8)], [0, h * 0.8 - 0.02, hd - 0.02, w * 0.9, 0.02, 0.02, accent],
      ...legs(0.07, h * 0.8, main, 0.1), [0, h * 0.25, 0, w - 0.26, 0.04, 0.04, main],
    ];
    case "shelf": return [[-hw + 0.02, 0, 0, 0.04, h, d, main], [hw - 0.02, 0, 0, 0.04, h, d, main], [0, 0, -hd + 0.01, w, h, 0.02, main], ...[0, 0.25, 0.5, 0.75, 0.97].map((t): Box => [0, h * t, 0, w, 0.03, d, main]), ...[0.03, 0.28, 0.53, 0.78].flatMap((t, i): Box[] => [[-w * 0.2, h * t, 0, w * 0.25, h * 0.17, d * 0.7, i % 2 ? second : accent], [w * 0.15, h * t, 0, w * 0.3, h * 0.15, d * 0.7, i % 2 ? accent : "#e05a47"]])];
    case "floor-lamp": return [[0, 0, 0, w * 0.7, 0.04, d * 0.7, accent], [0, 0.04, 0, 0.04, h * 0.75, 0.04, main], ...round(0, h * 0.75, 0, w, h * 0.25, d, second)];
    case "table-lamp": return [[0, 0, 0, w * 0.6, 0.03, d * 0.6, accent], [0, 0.03, 0, 0.03, h * 0.5, 0.03, main], [0, h * 0.5, 0, w, h * 0.5, d, second]];
    case "rug": return [[0, 0, 0, w, Math.max(h, 0.015), d, main], [0, 0.001, 0, w * 0.75, Math.max(h, 0.015), d * 0.75, second]];
    case "pot-plant": {
      // Round pot, soil, then a round bushy crown in three tones (E3).
      const leaf = foliage(prop.colors), light = tint(leaf, 1.25), dark = tint(leaf, 0.75);
      return [
        ...round(0, 0, 0, w * 0.55, h * 0.32, d * 0.55, second), ...round(0, h * 0.3, 0, w * 0.62, 0.04, d * 0.62, accent), [0, h * 0.32, 0, w * 0.5, 0.02, d * 0.5, "#5a4632"],
        ...round(0, h * 0.34, 0, w, h * 0.3, d, dark), ...round(0, h * 0.5, 0, w * 0.82, h * 0.26, d * 0.82, leaf),
        ...round(w * 0.05, h * 0.72, -d * 0.04, w * 0.5, h * 0.2, d * 0.5, light),
      ];
    }
    case "tree": {
      // Trunk, then a round canopy in three stacked rings (dark under, lit on top) that reads as a bushy crown (E3).
      const leaf = foliage(prop.colors), light = tint(leaf, 1.25), dark = tint(leaf, 0.75);
      return [
        ...round(0, 0, 0, w * 0.5, h * 0.16, d * 0.5, second), ...round(0, h * 0.15, 0, w * 0.56, 0.04, d * 0.56, accent),
        [0, h * 0.16, 0, 0.14, h * 0.4, 0.14, "#8a5a3a"],
        ...round(0, h * 0.42, 0, w, h * 0.22, d, dark), ...round(0, h * 0.6, 0, w * 0.86, h * 0.2, d * 0.86, leaf),
        ...round(-w * 0.06, h * 0.76, -d * 0.04, w * 0.56, h * 0.14, d * 0.56, light), ...round(0, h * 0.9, 0, w * 0.26, h * 0.1, d * 0.26, light),
      ];
    }
    case "screen": return [[0, 0, 0, 0.08, h * 0.5, 0.08, main], [0, h * 0.35, 0, w, h * 0.65, Math.min(d, 0.08), main], [0, h * 0.38, Math.min(d, 0.08) / 2, w * 0.92, h * 0.58, 0.01, second], [0, h * 0.4, Math.min(d, 0.08) / 2 + 0.005, w * 0.5, h * 0.05, 0.01, accent]];
    case "console": return [[0, 0, 0, w, h * 0.65, d * 0.7, main], [0, h * 0.65, 0.05, w, 0.06, d, second], [0, h * 0.71, -hd + 0.1, w * 0.8, h * 0.29, 0.06, main], [0, h * 0.74, -hd + 0.135, w * 0.72, h * 0.22, 0.01, accent], ...[-0.3, 0, 0.3].map((x): Box => [x * w, h * 0.71, 0.1, 0.08, 0.02, 0.08, accent]), ...[-0.28, -0.12, 0.04, 0.2].map((t, i): Box => [t * w, h * (0.78 + (i % 2) * 0.06), -hd + 0.14, w * 0.12, h * 0.03, 0.012, i % 2 ? AMBER_TEXT : tint(accent, 1.2)])];
    case "kiosk": return [[0, 0, 0, w, 0.08, d, main], [0, 0.08, 0, w * 0.5, h * 0.55, d * 0.4, main], [0, h * 0.6, 0, w, h * 0.4, d * 0.3, main], [0, h * 0.63, d * 0.15, w * 0.88, h * 0.34, 0.01, second], [0, h * 0.6, d * 0.15 + 0.005, w * 0.5, 0.02, 0.01, accent]];
    case "rack": return [[-hw + 0.03, 0, -hd + 0.03, 0.05, h, 0.05, main], [hw - 0.03, 0, -hd + 0.03, 0.05, h, 0.05, main], [-hw + 0.03, 0, hd - 0.03, 0.05, h, 0.05, main], [hw - 0.03, 0, hd - 0.03, 0.05, h, 0.05, main], ...[0.05, 0.38, 0.7].flatMap((t): Box[] => [[0, h * t, 0, w, 0.04, d, main], [0, h * t + 0.04, 0, w * 0.8, h * 0.18, d * 0.7, second]]), [0, h * 0.95, hd, w * 0.6, 0.03, 0.01, accent]];
    case "tank": return [...round(0, 0, 0, w, h * 0.9, d, main), ...round(0, h * 0.9, 0, w * 0.82, h * 0.1, d * 0.82, second), ...round(0, h * 0.4, 0, w * 1.0, h * 0.08, d * 1.0, accent), [-w * 0.18, h * 0.55, d * 0.3, w * 0.12, h * 0.25, 0.02, tint(main, 1.25)]];
    case "crate": return [[0, 0, 0, w, h, d, main], ...[-1, 1].flatMap((sx): Box[] => [[sx * (hw - 0.04), 0, hd, 0.08, h, 0.02, second], [sx * (hw - 0.04), 0, -hd, 0.08, h, 0.02, second]]), [0, h * 0.45, hd + 0.01, w * 0.5, 0.08, 0.01, accent]];
    case "pod": return [[0, 0, 0, w, 0.12, d, main], [0, 0.12, -hd + 0.03, w, h - 0.12, 0.06, main], [-hw + 0.03, 0.12, 0, 0.06, h - 0.12, d, second], [hw - 0.03, 0.12, 0, 0.06, h - 0.12, d, second], [0, 0.12, hd - 0.03, w * 0.6, h - 0.12, 0.04, second], [0, h - 0.05, 0, w, 0.05, d, accent]];
    case "basin": return [[0, 0, -hd + 0.1, 0.12, h * 0.85, 0.12, second], [0, h * 0.82, 0, w, h * 0.12, d, main], [0, h * 0.86, -0.02, w * 0.7, 0.02, d * 0.6, "#cfe7f3"], [0, h * 0.94, -hd + 0.08, 0.04, 0.12, 0.04, second], [0, h * 1.05, -hd + 0.02, w * 0.9, h * 0.6, 0.02, accent]];
    case "toilet": return [[0, 0, 0.05, w * 0.6, h * 0.5, d * 0.7, main], [0, h * 0.45, 0.02, w, h * 0.08, d * 0.75, main], [0, 0, -hd + 0.08, w, h, 0.16, main], [0, h * 0.75, -hd + 0.165, w * 0.4, h * 0.12, 0.01, second]];
    case "sign": return [[0, 0, 0, w * 0.6, 0.05, d, DARK], [0, 0.05, 0, 0.06, h * 0.3, 0.06, second], [0, h * 0.3, 0, w, h * 0.7, Math.min(d, 0.08), main], [0, h * 0.55, Math.min(d, 0.08) / 2, w * 0.6, h * 0.25, 0.01, accent]];
    case "podium": return [...round(0, 0, 0, w, h * 0.12, d * 0.9, tint(main, 0.85)), [0, h * 0.12, 0, w * 0.8, h * 0.76, d * 0.7, main], ...round(0, h * 0.85, -0.03, w, h * 0.15, d, second), [0, h * 0.4, d * 0.35, w * 0.6, 0.06, 0.01, accent]];
    case "stage": return [[0, 0, 0, w, h, d, main], [0, h, 0, w * 0.96, 0.01, d * 0.96, second], [0, h * 0.4, hd + 0.005, w, 0.05, 0.01, accent]];
    case "trellis": return [[-hw + 0.04, 0, 0, 0.06, h, 0.06, main], [hw - 0.04, 0, 0, 0.06, h, 0.06, main], ...[0.3, 0.6, 0.9].map((t): Box => [0, h * t, 0, w, 0.04, 0.04, main]), [0, 0.1, 0, w * 0.9, h * 0.85, d * 0.6, second], [0, 0, 0, w, 0.25, d, accent]];
    case "goal": return [[-hw + 0.05, 0, 0, 0.08, h, 0.08, main], [hw - 0.05, 0, 0, 0.08, h, 0.08, main], [0, h - 0.08, 0, w, 0.08, 0.08, main], [0, 0.1, -hd + 0.05, w * 0.95, h * 0.85, 0.02, second], [0, 0, 0, w, 0.03, d, accent]];
    case "bleacher": return [0, 1, 2].flatMap((step): Box[] => [[0, 0, hd - d * (step + 0.5) / 3, w, h * (step + 1) / 3, d / 3, main], [0, h * (step + 1) / 3, hd - d * (step + 0.5) / 3, w * 0.96, 0.06, d / 3 * 0.8, second]]);
    case "bike": return [[0, 0, 0, 0.1, 0.06, d, main], [0, 0.06, -hd + 0.2, 0.08, h * 0.6, 0.08, main], [0, h * 0.62, -hd + 0.2, w * 0.5, 0.06, 0.2, second], [0, 0.06, hd - 0.25, 0.08, h * 0.85, 0.08, main], [0, h * 0.88, hd - 0.25, w, 0.05, 0.08, second], [0, h * 0.8, hd - 0.2, 0.2, 0.14, 0.02, accent], [0, 0.15, 0, 0.3, 0.3, 0.08, second]];
    case "bot": return [[0, 0.05, 0, w, h * 0.6, d, main], [0, h * 0.65, 0, w * 0.7, h * 0.35, d * 0.7, main], [0, h * 0.75, d * 0.35, w * 0.35, h * 0.1, 0.01, accent], [-hw + 0.1, 0, 0, 0.15, 0.08, d * 0.6, second], [hw - 0.1, 0, 0, 0.15, 0.08, d * 0.6, second]];
    case "pipe": return [[0, h * 0.4, 0, w, h * 0.25, h * 0.25, main], [0, 0, 0, h * 0.25, h, h * 0.25, main], [0, h * 0.35, 0, h * 0.35, h * 0.35, h * 0.35, second], [w * 0.3, h * 0.65, 0, 0.12, 0.08, 0.12, accent], [-w * 0.3, h * 0.65, 0, 0.12, 0.08, 0.12, accent]];
    case "grate": return [[0, 0, 0, w, Math.max(h, 0.02), d, main], ...[-0.3, -0.1, 0.1, 0.3].map((t): Box => [t * w, 0.001, 0, 0.04, Math.max(h, 0.02), d * 0.85, second])];
    case "beacon": return [[0, 0, 0, w, 0.06, d, main], [0, 0.06, 0, w * 0.3, h * 0.8, d * 0.3, main], [0, h * 0.85, 0, w * 0.7, h * 0.15, d * 0.7, second]];
    case "frame": return [[-hw + 0.04, 0, 0, 0.08, h, d, main], [hw - 0.04, 0, 0, 0.08, h, d, main], [0, h - 0.08, 0, w, 0.08, d, main], [0, 0.04, 0, w - 0.16, h - 0.12, Math.min(d, 0.04), second], [0, h - 0.12, d / 2, w * 0.8, 0.03, 0.01, accent]];
    case "appliance": return [
      // A door (or two, for tall machines) with a handle, a status light and a vented top.
      [0, 0.03, 0, w, h - 0.03, d, main], [0, 0, 0, w * 0.94, 0.03, d * 0.9, DARK],
      ...(h > 1.2 ? [[0, h * 0.62, hd, w * 0.9, h * 0.34, 0.012, tint(main, 0.9)], [0, h * 0.05, hd, w * 0.9, h * 0.54, 0.012, tint(main, 0.9)], handle(w * 0.36, h * 0.66, h * 0.16), handle(w * 0.36, h * 0.38, h * 0.16)] as Box[]
        : [[0, h * 0.12, hd, w * 0.86, h * 0.62, 0.012, second], handle(w * 0.34, h * 0.35, h * 0.2)] as Box[]),
      [-w * 0.3, h * 0.86, hd + 0.01, 0.06, 0.03, 0.01, accent],
      ...topInset(h, tint(main, 0.92)), ...[-0.25, 0, 0.25].map((t): Box => [t * w, h, d * 0.1, w * 0.16, 0.016, d * 0.4, DARK]),
    ];
    case "locker": return [[0, 0, 0, w, h, d, main], ...[-1, 0, 1].map((i): Box => [i * w / 3, 0.05, hd, w / 3 - 0.03, h * 0.94, 0.012, tint(main, 0.86)]), ...[-1, 0, 1].map((i): Box => [i * w / 3 + w / 9, h * 0.5, hd + 0.006, 0.02, 0.1, 0.01, accent]), ...topInset(h), ...[-1, 0, 1].map((i) => handle(i * w / 3 + w / 9, h * 0.5, h * 0.12))];
    case "planter": return [[0, 0, 0, w, h * 0.6, d, main], [0, h * 0.58, 0, w * 1.02, 0.04, d * 1.02, accent], [0, h * 0.6, 0, w * 0.92, h * 0.4, d * 0.8, second]];
    case "hover-bike": return [[0, 0.25, 0, w * 0.6, h * 0.35, d * 0.9, main], [0, 0.6, -0.2, w * 0.5, 0.12, d * 0.35, DARK], [0, 0.55, hd - 0.25, w * 0.4, h * 0.35, 0.2, main], [0, 0.85, hd - 0.2, w, 0.05, 0.06, second], [0, 0.18, 0, w * 0.64, 0.05, d * 0.8, accent], [0, 0.4, hd - 0.02, w * 0.3, 0.08, 0.02, accent]];
  }
}
