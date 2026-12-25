import { trimmed } from "../figures/figure.js";
import type { ArtGrid } from "../voxelArt/artGrid.js";
import type { PersonPart } from "./personFigure.js";

/** A part that is built when a picture first shows it: most people never yawn, and many are never seen from the side. */
export function laterPart(where: Omit<PersonPart, "grid">, build: () => ArtGrid): PersonPart {
  let built: PersonPart | undefined;
  const part = () => (built ??= trimmed({ ...where, grid: build() }));
  return { ...where, get grid() { return part().grid; }, get corner() { return part().corner; } };
}
