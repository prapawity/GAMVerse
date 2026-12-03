import type { ShipProp } from "@gammyverse/shared";

// Box models for the spaceship prop set, built from each prop's kind, real size and three colours (main, second,
// accent). Same conventions as boxModels.ts: [x, bottom y, z, width, height, depth, colour]; +z is a prop's front, and
// seats face -z, so their backrest is at +z.
export type Box = readonly [x: number, y: number, z: number, w: number, h: number, d: number, color: string];

const DARK = "#2b2f36";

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
  switch (prop.kind) {
    case "bed": return [[0, 0, 0, w, h * 0.3, d, main], [0, h * 0.3, 0.02, w * 0.92, h * 0.2, d * 0.95, "#f4f1ea"], [0, 0, -hd + 0.04, w, h, 0.08, main], [0, h * 0.5, -hd + 0.3, w * 0.7, h * 0.12, 0.3, "#ffffff"], [0, h * 0.5, hd * 0.3, w * 0.94, h * 0.06, d * 0.6, second], [0, h * 0.9, -hd + 0.09, w * 0.5, 0.05, 0.02, accent]];
    case "cabinet": return [[0, 0, 0, w, h * 0.95, d, main], [0, h * 0.95, 0, w, h * 0.05, d, second], [0, h * 0.08, hd, w * 0.94, h * 0.8, 0.01, second], [0, h * 0.86, hd + 0.005, w * 0.9, 0.03, 0.01, accent]];
    case "wardrobe": return [[0, 0, 0, w, h, d, main], [-w * 0.25, 0.05, hd, w * 0.48, h * 0.94, 0.01, second], [w * 0.25, 0.05, hd, w * 0.48, h * 0.94, 0.01, second], [0, 0.05, hd + 0.005, 0.02, h * 0.94, 0.01, accent]];
    case "desk": return [[0, h * 0.62, 0, w, 0.05, d, main], ...legs(0.06, h * 0.62, second), [0, h * 0.67, -hd + 0.12, w * 0.45, h * 0.3, 0.04, DARK], [0, h * 0.7, -hd + 0.1, w * 0.4, h * 0.25, 0.01, accent], [0, h * 0.67, 0, w * 0.35, 0.02, 0.14, DARK]];
    case "table": return [[0, h - 0.05, 0, w, 0.05, d, main], ...legs(0.06, h - 0.05, second), [0, h - 0.07, hd, w, 0.02, 0.01, accent]];
    case "round-table": return [[0, h - 0.05, 0, w, 0.05, d, main], [0, 0, 0, w * 0.15, h - 0.05, d * 0.15, second], [0, 0, 0, w * 0.5, 0.04, d * 0.5, second], [0, h, 0, w * 0.6, 0.01, d * 0.6, accent]];
    case "chair": return [[0, 0, 0, w * 0.8, 0.04, 0.08, second], [0, 0, 0, 0.08, 0.04, d * 0.8, second], [0, 0.04, 0, 0.06, h * 0.4, 0.06, second], [0, h * 0.44, -0.02, w, 0.07, d * 0.9, main], [0, h * 0.51, hd - 0.05, w * 0.95, h * 0.49, 0.08, main], [0, h * 0.55, hd - 0.005, w * 0.8, h * 0.4, 0.01, accent]];
    case "armchair": return [[0, 0, 0, w, h * 0.45, d, main], [0, h * 0.45, -0.04, w * 0.7, h * 0.12, d * 0.8, second], [0, h * 0.45, hd - 0.1, w, h * 0.55, 0.2, main], [-hw + 0.08, h * 0.45, 0, 0.16, h * 0.25, d, main], [hw - 0.08, h * 0.45, 0, 0.16, h * 0.25, d, main], ...legs(0.06, 0.05, accent)];
    case "sofa": {
      const seats = Math.max(2, Math.round(w / 0.7));
      const seatW = (w - 0.32) / seats;
      return [[0, 0.05, 0, w, h * 0.35, d, main], ...Array.from({ length: seats }, (_, i): Box => [-hw + 0.16 + seatW * (i + 0.5), h * 0.4, -0.06, seatW - 0.03, h * 0.14, d * 0.68, second]), [0, h * 0.4, hd - 0.12, w - 0.32, h * 0.6, 0.24, main], [-hw + 0.08, 0.05, 0, 0.16, h * 0.65, d, main], [hw - 0.08, 0.05, 0, 0.16, h * 0.65, d, main], ...legs(0.06, 0.05, accent)];
    }
    case "stool": return [[0, 0, 0, w * 0.6, 0.04, d * 0.6, accent], [0, 0.04, 0, 0.06, h - 0.1, 0.06, main], [0, h - 0.08, 0, w, 0.08, d, second]];
    case "bench": return [[0, h * 0.8, 0, w, h * 0.12, d, second], [0, h * 0.92, 0, w * 0.96, h * 0.08, d * 0.9, second], ...legs(0.06, h * 0.8, main, 0.1)];
    case "shelf": return [[-hw + 0.02, 0, 0, 0.04, h, d, main], [hw - 0.02, 0, 0, 0.04, h, d, main], [0, 0, -hd + 0.01, w, h, 0.02, main], ...[0, 0.25, 0.5, 0.75, 0.97].map((t): Box => [0, h * t, 0, w, 0.03, d, main]), ...[0.03, 0.28, 0.53, 0.78].flatMap((t, i): Box[] => [[-w * 0.2, h * t, 0, w * 0.25, h * 0.17, d * 0.7, i % 2 ? second : accent], [w * 0.15, h * t, 0, w * 0.3, h * 0.15, d * 0.7, i % 2 ? accent : "#e05a47"]])];
    case "floor-lamp": return [[0, 0, 0, w * 0.7, 0.04, d * 0.7, accent], [0, 0.04, 0, 0.04, h * 0.75, 0.04, main], [0, h * 0.75, 0, w, h * 0.25, d, second]];
    case "table-lamp": return [[0, 0, 0, w * 0.6, 0.03, d * 0.6, accent], [0, 0.03, 0, 0.03, h * 0.5, 0.03, main], [0, h * 0.5, 0, w, h * 0.5, d, second]];
    case "rug": return [[0, 0, 0, w, Math.max(h, 0.015), d, main], [0, 0.001, 0, w * 0.75, Math.max(h, 0.015), d * 0.75, second]];
    case "pot-plant": return [[0, 0, 0, w * 0.6, h * 0.35, d * 0.6, second], [0, h * 0.33, 0, w * 0.62, 0.04, d * 0.62, accent], [0, h * 0.35, 0, w, h * 0.45, d, main], [0, h * 0.8, 0, w * 0.6, h * 0.2, d * 0.6, main]];
    case "tree": return [[0, 0, 0, w * 0.55, h * 0.18, d * 0.55, second], [0, h * 0.17, 0, w * 0.57, 0.04, d * 0.57, accent], [0, h * 0.18, 0, 0.12, h * 0.35, 0.12, "#8a5a3a"], [0, h * 0.45, 0, w, h * 0.35, d, main], [0, h * 0.8, 0, w * 0.6, h * 0.2, d * 0.6, main]];
    case "screen": return [[0, 0, 0, 0.08, h * 0.5, 0.08, main], [0, h * 0.35, 0, w, h * 0.65, Math.min(d, 0.08), main], [0, h * 0.38, Math.min(d, 0.08) / 2, w * 0.92, h * 0.58, 0.01, second], [0, h * 0.4, Math.min(d, 0.08) / 2 + 0.005, w * 0.5, h * 0.05, 0.01, accent]];
    case "console": return [[0, 0, 0, w, h * 0.65, d * 0.7, main], [0, h * 0.65, 0.05, w, 0.06, d, second], [0, h * 0.71, -hd + 0.1, w * 0.8, h * 0.29, 0.06, main], [0, h * 0.74, -hd + 0.135, w * 0.72, h * 0.22, 0.01, accent], ...[-0.3, 0, 0.3].map((x): Box => [x * w, h * 0.71, 0.1, 0.08, 0.02, 0.08, accent])];
    case "kiosk": return [[0, 0, 0, w, 0.08, d, main], [0, 0.08, 0, w * 0.5, h * 0.55, d * 0.4, main], [0, h * 0.6, 0, w, h * 0.4, d * 0.3, main], [0, h * 0.63, d * 0.15, w * 0.88, h * 0.34, 0.01, second], [0, h * 0.6, d * 0.15 + 0.005, w * 0.5, 0.02, 0.01, accent]];
    case "rack": return [[-hw + 0.03, 0, -hd + 0.03, 0.05, h, 0.05, main], [hw - 0.03, 0, -hd + 0.03, 0.05, h, 0.05, main], [-hw + 0.03, 0, hd - 0.03, 0.05, h, 0.05, main], [hw - 0.03, 0, hd - 0.03, 0.05, h, 0.05, main], ...[0.05, 0.38, 0.7].flatMap((t): Box[] => [[0, h * t, 0, w, 0.04, d, main], [0, h * t + 0.04, 0, w * 0.8, h * 0.18, d * 0.7, second]]), [0, h * 0.95, hd, w * 0.6, 0.03, 0.01, accent]];
    case "tank": return [[0, 0, 0, w, h * 0.9, d, main], [0, h * 0.9, 0, w * 0.85, h * 0.1, d * 0.85, second], [0, h * 0.4, 0, w * 1.02, h * 0.08, d * 1.02, accent]];
    case "crate": return [[0, 0, 0, w, h, d, main], ...[-1, 1].flatMap((sx): Box[] => [[sx * (hw - 0.04), 0, hd, 0.08, h, 0.02, second], [sx * (hw - 0.04), 0, -hd, 0.08, h, 0.02, second]]), [0, h * 0.45, hd + 0.01, w * 0.5, 0.08, 0.01, accent]];
    case "pod": return [[0, 0, 0, w, 0.12, d, main], [0, 0.12, -hd + 0.03, w, h - 0.12, 0.06, main], [-hw + 0.03, 0.12, 0, 0.06, h - 0.12, d, second], [hw - 0.03, 0.12, 0, 0.06, h - 0.12, d, second], [0, 0.12, hd - 0.03, w * 0.6, h - 0.12, 0.04, second], [0, h - 0.05, 0, w, 0.05, d, accent]];
    case "basin": return [[0, 0, -hd + 0.1, 0.12, h * 0.85, 0.12, second], [0, h * 0.82, 0, w, h * 0.12, d, main], [0, h * 0.86, -0.02, w * 0.7, 0.02, d * 0.6, "#cfe7f3"], [0, h * 0.94, -hd + 0.08, 0.04, 0.12, 0.04, second], [0, h * 1.05, -hd + 0.02, w * 0.9, h * 0.6, 0.02, accent]];
    case "toilet": return [[0, 0, 0.05, w * 0.6, h * 0.5, d * 0.7, main], [0, h * 0.45, 0.02, w, h * 0.08, d * 0.75, main], [0, 0, -hd + 0.08, w, h, 0.16, main], [0, h * 0.75, -hd + 0.165, w * 0.4, h * 0.12, 0.01, second]];
    case "sign": return [[0, 0, 0, w * 0.6, 0.05, d, DARK], [0, 0.05, 0, 0.06, h * 0.3, 0.06, second], [0, h * 0.3, 0, w, h * 0.7, Math.min(d, 0.08), main], [0, h * 0.55, Math.min(d, 0.08) / 2, w * 0.6, h * 0.25, 0.01, accent]];
    case "podium": return [[0, 0, 0, w, h * 0.9, d * 0.8, main], [0, h * 0.85, -0.03, w, h * 0.15, d, second], [0, h * 0.4, d * 0.4, w * 0.8, 0.06, 0.01, accent]];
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
    case "appliance": return [[0, 0, 0, w, h, d, main], [0, h * 0.08, hd, w * 0.9, h * 0.84, 0.01, second], [w * 0.3, h * 0.85, hd + 0.006, w * 0.15, h * 0.04, 0.01, accent]];
    case "locker": return [[0, 0, 0, w, h, d, main], ...[-1, 0, 1].map((i): Box => [i * w / 3, 0.05, hd, w / 3 - 0.03, h * 0.94, 0.01, second]), ...[-1, 0, 1].map((i): Box => [i * w / 3 + w / 9, h * 0.5, hd + 0.006, 0.02, 0.1, 0.01, accent])];
    case "planter": return [[0, 0, 0, w, h * 0.6, d, main], [0, h * 0.58, 0, w * 1.02, 0.04, d * 1.02, accent], [0, h * 0.6, 0, w * 0.92, h * 0.4, d * 0.8, second]];
    case "hover-bike": return [[0, 0.25, 0, w * 0.6, h * 0.35, d * 0.9, main], [0, 0.6, -0.2, w * 0.5, 0.12, d * 0.35, DARK], [0, 0.55, hd - 0.25, w * 0.4, h * 0.35, 0.2, main], [0, 0.85, hd - 0.2, w, 0.05, 0.06, second], [0, 0.18, 0, w * 0.64, 0.05, d * 0.8, accent], [0, 0.4, hd - 0.02, w * 0.3, 0.08, 0.02, accent]];
  }
}
