import type { Box } from "./boxModelTypes";

const COLOURS = ["#e8742a", "#3f74c9", "#4aa36c", "#c25bd6", "#e04f5f", "#f2c14e"] as const;
const DARK = "#2b2f36";
const GLOW = "#6fe3ff";

/** Eighteen blasters in six distinct silhouettes, barrel pointing toward -z. */
export function blasterBoxes(index: number): Box[] {
  const colour = COLOURS[index % COLOURS.length]!;
  const family = Math.floor(index / 3);
  const barrel = [0.13, 0.25, 0.34, 0.2, 0.3, 0.22][family]!;
  const bodyWidth = [0.075, 0.09, 0.08, 0.14, 0.13, 0.12][family]!;
  const boxes: Box[] = [
    [0, 0.1, 0, bodyWidth, 0.1, 0.25, colour],
    [0, 0.13, -0.125 - barrel / 2, 0.05, 0.05, barrel, DARK],
    [0, 0.13, -0.125 - barrel, 0.06, 0.06, 0.025, GLOW],
    [0, 0, 0.06, 0.06, 0.12, 0.06, DARK],
  ];
  if (family === 0) boxes.push([0, 0.16, -0.02, 0.05, 0.03, 0.12, DARK]);
  if (family === 1) boxes.push([0, 0.1, 0.22, 0.065, 0.07, 0.2, DARK], [0, 0.2, -0.02, 0.04, 0.04, 0.12, DARK]);
  if (family === 2) boxes.push([0, 0.1, 0.22, 0.05, 0.06, 0.2, DARK], [0, 0.2, -0.06, 0.055, 0.045, 0.18, DARK], [0, 0.2, -0.16, 0.04, 0.04, 0.01, GLOW]);
  if (family === 3) boxes.push([0, 0.08, -0.16, 0.13, 0.09, 0.19, colour], [0, 0.02, -0.03, 0.11, 0.1, 0.11, DARK]);
  if (family === 4) boxes.push([-0.075, 0.12, -0.16, 0.04, 0.05, 0.3, DARK], [0.075, 0.12, -0.16, 0.04, 0.05, 0.3, DARK], [0, 0.19, 0.01, 0.1, 0.04, 0.16, GLOW]);
  if (family === 5) boxes.push([0, 0.11, -0.2, 0.17, 0.12, 0.2, colour], [0, 0.12, -0.31, 0.12, 0.1, 0.04, GLOW], [0, 0.04, 0, 0.13, 0.1, 0.12, DARK]);
  if (index % 3 === 1) boxes.push([0, 0.19, 0.05, 0.045, 0.03, 0.09, GLOW]);
  if (index % 3 === 2) boxes.push([0.06, 0.1, -0.02, 0.03, 0.04, 0.12, GLOW]);
  return boxes;
}
