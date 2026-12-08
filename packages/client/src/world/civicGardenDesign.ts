/** Muted planting islands sit below the existing, editable paths and trees. */
export const GARDEN_BASE_COLOR = "#72966c";
export const GARDEN_ISLAND_COLORS = ["#7fa477", "#698b64", "#86a87a"] as const;

export function gardenIslands(widthM: number, depthM: number) {
  return [
    { x: -0.29 * widthM, z: -0.22 * depthM, rx: widthM * 0.16, rz: depthM * 0.16, color: GARDEN_ISLAND_COLORS[0] },
    { x: 0.26 * widthM, z: -0.25 * depthM, rx: widthM * 0.18, rz: depthM * 0.13, color: GARDEN_ISLAND_COLORS[1] },
    { x: -0.22 * widthM, z: 0.25 * depthM, rx: widthM * 0.19, rz: depthM * 0.14, color: GARDEN_ISLAND_COLORS[1] },
    { x: 0.29 * widthM, z: 0.24 * depthM, rx: widthM * 0.14, rz: depthM * 0.17, color: GARDEN_ISLAND_COLORS[2] },
  ];
}

/** Small ground-cover patches are decorative and do not change walkability. */
export function gardenGroundCover(widthM: number, depthM: number) {
  return Array.from({ length: 60 }, (_, i) => ({
    x: (((i * 37) % 97) / 97 - 0.5) * (widthM - 4),
    z: (((i * 53 + 17) % 89) / 89 - 0.5) * (depthM - 4),
    width: 0.28 + (i % 3) * 0.08,
    color: i % 2 ? "#668c61" : "#91ae7c",
  }));
}
