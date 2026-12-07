import { VOXEL_ANIM as A, voxelNoise as n } from "./voxelGrid.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

/** Grain for wood: darker streaks every few rows. */
const wood = (a: string, b: string) => (x: number, y: number, z: number) => (y % 3 === 0 && n(x, 0, z) > 0.4 ? b : a);
const plank = (a: string, b: string) => (x: number, _y: number, z: number) => ((x + z) % 4 === 0 ? b : a);
const leg = (g: import("./voxelGrid.js").VoxelGrid, x: number, z: number, h: number, c: string, s = 2) => g.box(x, 0, z, x + s, h, z + s, c);

export const SAMPLE_VOXEL_PROPS: VoxelPropDef[] = [
  { asset: "vx-bed-single-checked", label: "Single bed, checked blanket", group: "Bedroom", size: [16, 14, 32], collision: true, seat: 8, build: (g) => {
    g.box(0, 0, 0, 16, 5, 32, wood("#8a5a3b", "#7a4c30")).box(0, 0, 0, 16, 14, 2, wood("#8a5a3b", "#7a4c30")).box(1, 12, 0, 15, 13, 2, "#a8744d");
    g.box(1, 5, 2, 15, 8, 31, "#f3efe6").box(2, 8, 3, 14, 10, 9, "#ffffff");
    g.box(0, 7, 12, 16, 9, 32, (x, _y, z) => (((x >> 1) + (z >> 1)) % 2 ? "#3f74c9" : "#4a83d8")).box(0, 8, 12, 16, 9, 14, "#d9e6ff");
  } },
  { asset: "vx-wardrobe-oak", label: "Oak wardrobe", group: "Bedroom", size: [16, 31, 10], collision: true, build: (g) => {
    g.box(0, 1, 0, 16, 30, 9, wood("#c48a55", "#b57c49")).box(0, 0, 1, 16, 1, 8, "#5b3a26").box(0, 30, 0, 16, 31, 10, "#9b6a40");
    g.box(1, 2, 9, 7, 29, 10, plank("#d39a63", "#c48a55")).box(9, 2, 9, 15, 29, 10, plank("#d39a63", "#c48a55")).box(7, 2, 9, 9, 29, 10, "#7a4c30");
    g.box(6, 14, 9, 7, 18, 10, "#e8c35a").box(9, 14, 9, 10, 18, 10, "#e8c35a");
  } },
  { asset: "vx-desk-computer", label: "Computer desk", group: "Office", size: [24, 23, 12], collision: true, build: (g) => {
    g.box(0, 11, 0, 24, 12, 12, "#d9b98a").box(0, 0, 1, 2, 11, 11, "#b8956a").box(16, 0, 1, 24, 11, 11, wood("#c9a678", "#b8956a"));
    g.box(17, 6, 11, 23, 10, 12, "#e2c493").box(17, 1, 11, 23, 5, 12, "#e2c493").box(19, 8, 11, 21, 9, 12, "#555b63").box(19, 3, 11, 21, 4, 12, "#555b63");
    g.box(6, 12, 3, 16, 13, 6, "#333a44").box(10, 13, 4, 12, 15, 5, "#333a44").box(4, 15, 3, 18, 23, 5, "#2b2f36");
    g.box(5, 16, 5, 17, 22, 6, (x, y) => ((y === 20 && x < 12) || (y === 18 && x < 15) ? "#bdf4ff" : "#4fc3e8"), A.glow);
    g.box(6, 12, 8, 15, 13, 10, "#e9eef2").box(17, 12, 8, 19, 13, 10, "#e9eef2");
    g.box(1, 12, 2, 3, 15, 4, "#e85d4a").box(1, 15, 2, 3, 16, 4, "#6b4026").box(1, 16, 2, 3, 19, 4, (x, y) => (n(x, y, 3) > 0.45 ? "#f4f1ea" : null), A.steam);
  } },
  { asset: "vx-chair-office-orange", label: "Office chair, orange", group: "Office", size: [12, 20, 12], collision: true, seat: 9, build: (g) => {
    g.box(5, 0, 1, 7, 1, 11, "#2b2f36").box(1, 0, 5, 11, 1, 7, "#2b2f36").box(5, 1, 5, 7, 7, 7, "#6b717b");
    g.box(1, 7, 1, 11, 9, 11, "#e0703a").box(1, 9, 1, 11, 20, 3, (_x, y) => (y % 4 === 0 ? "#c75f2f" : "#e0703a"));
    g.box(0, 11, 4, 1, 12, 10, "#2b2f36").box(11, 11, 4, 12, 12, 10, "#2b2f36").box(0, 9, 6, 1, 11, 7, "#2b2f36").box(11, 9, 6, 12, 11, 7, "#2b2f36");
  } },
  { asset: "vx-armchair-teal", label: "Teal armchair", group: "Living room", size: [16, 17, 15], collision: true, seat: 8, build: (g) => {
    g.box(0, 1, 0, 16, 6, 15, "#2fa596").box(3, 6, 3, 13, 8, 15, (x, _y, z) => ((x + z) % 5 === 0 ? "#3fbfae" : "#45c9b8"));
    g.box(0, 6, 0, 16, 17, 4, "#2fa596").box(3, 9, 3, 13, 15, 4, "#3fbfae");
    for (const [x, y] of [[5, 13], [10, 13], [5, 10], [10, 10]] as const) g.set(x, y, 4, "#1d7a6e");
    g.box(0, 6, 0, 3, 11, 15, "#36b3a3").box(13, 6, 0, 16, 11, 15, "#36b3a3").box(0, 11, 1, 3, 12, 15, "#45c9b8").box(13, 11, 1, 16, 12, 15, "#45c9b8");
    for (const [x, z] of [[1, 1], [13, 1], [1, 12], [13, 12]] as const) leg(g, x, z, 1, "#7a4c30");
  } },
  { asset: "vx-sofa-plum", label: "Plum two-seat sofa", group: "Living room", size: [32, 16, 14], collision: true, seat: 8, build: (g) => {
    g.box(0, 1, 0, 32, 6, 14, "#7d5ab5");
    for (const x of [2, 16]) g.box(x, 6, 3, x + 14, 8, 14, "#9a76d1");
    g.box(0, 6, 0, 32, 16, 4, "#7d5ab5"); for (const x of [3, 17]) g.box(x, 8, 4, x + 12, 15, 5, "#8f6bc6");
    g.box(0, 6, 0, 2, 11, 14, "#8a66c2").box(30, 6, 0, 32, 11, 14, "#8a66c2");
    g.box(3, 8, 5, 7, 12, 7, "#f2c14e").box(25, 8, 5, 29, 12, 7, "#ef7b6b");
    for (const [x, z] of [[1, 1], [29, 1], [1, 11], [29, 11]] as const) leg(g, x, z, 1, "#3b2a26");
  } },
  { asset: "vx-bookshelf-mixed", label: "Bookshelf, mixed books", group: "Storage", size: [16, 28, 7], collision: true, shelf: true, build: (g) => {
    const books = ["#d94f4f", "#3f74c9", "#f2c14e", "#4aa36c", "#9a76d1", "#ef7b6b", "#2fa596"];
    g.box(0, 0, 0, 16, 28, 7, "#8a5a3b").clear(1, 1, 1, 15, 27, 7);
    for (const y of [7, 14, 21]) g.box(1, y, 1, 15, y + 1, 7, "#9b6a40");
    [1, 8, 15, 22].forEach((y, row) => {
      let x = 1;
      while (x < 15) {
        const w = 1 + Math.floor(n(x, y, row) * 2), h = 4 + Math.floor(n(y, x, 3) * 3);
        if (n(x, row, 9) > 0.15) g.box(x, y, 1 + (row % 2), Math.min(15, x + w), y + Math.min(h, 6), 6, books[Math.floor(n(x, y, 5) * books.length)]!);
        x += w;
      }
    });
  } },
  { asset: "vx-fridge-white", label: "White fridge", group: "Kitchen", size: [12, 30, 12], collision: true, build: (g) => {
    g.box(0, 1, 0, 12, 30, 11, "#e8ecef").box(0, 0, 1, 12, 1, 10, "#555c66");
    g.box(0, 19, 11, 12, 20, 12, "#b9c2ca").box(1, 20, 11, 11, 29, 12, "#f4f6f8").box(1, 2, 11, 11, 19, 12, "#f4f6f8");
    g.box(9, 22, 11, 10, 27, 12, "#8b96a3").box(9, 12, 11, 10, 17, 12, "#8b96a3");
    g.box(2, 27, 11, 4, 28, 12, "#ff6b6b").set(5, 24, 11, "#5ad1ff", A.blink).box(4, 5, 11, 6, 8, 12, "#ffffff").set(3, 7, 11, "#f2c14e");
  } },
  { asset: "vx-tree-potted-round", label: "Potted round tree", group: "Plants", size: [16, 30, 16], collision: true, build: (g) => {
    g.box(4, 0, 4, 12, 6, 12, (_x, y) => (y === 5 ? "#c66a43" : "#d9794d")).box(5, 5, 5, 11, 6, 11, "#5b3a26");
    g.box(7, 6, 7, 9, 18, 9, (_x, y) => (y % 3 ? "#7a4c30" : "#6a4028"));
    const leaves = ["#3e8e41", "#4aa84d", "#5fc25a", "#357a38"];
    g.box(0, 14, 0, 16, 30, 16, (x, y, z) => (Math.hypot(x - 7.5, (y - 21) * 1.1, z - 7.5) < 7.5 - n(x, y, z) * 1.2 ? leaves[Math.floor(n(z, x, y) * 4)]! : null), A.sway);
  } },
  { asset: "vx-floor-lamp-cream", label: "Floor lamp, cream shade", group: "Lighting", size: [10, 29, 10], collision: true, build: (g) => {
    g.box(2, 0, 2, 8, 1, 8, "#2b2f36").box(4, 1, 4, 6, 22, 6, "#3a3f47");
    g.box(1, 22, 1, 9, 29, 9, (_x, y) => (y === 22 || y === 28 ? "#f0d9a8" : "#fff2c4"), A.glow).clear(2, 22, 2, 8, 23, 8);
  } },
];
