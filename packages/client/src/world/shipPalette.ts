// Colours of the spaceship theme (PROJECT_DOCS.md, Spaceship theme), shared by the 3D and 2D renderers.
export const SHIP_PALETTE = {
  /** Transit corridor floor (was asphalt). */
  corridor: "#2f3742",
  /** Corridor side faces in the 2D view. */
  corridorFace: "#1a2029",
  /** Corridor edge trim. */
  corridorEdge: "#7f8b99",
  /** Guide lights down the centre of an avenue. */
  guideLight: "#6fe3ff",
  /** Guide lights of a small corridor. */
  guideLightDim: "#a9c3d6",
  /** Glass of the garden dome and the light frame of the sports deck. */
  domeGlass: "#bfeaff",
  domeFrame: "#8fdcff",
  /** Sliding door leaf and its inset panel (doors used to be timber). */
  doorPanel: "#5b6675",
  doorInset: "#7f8b99",
} as const;
