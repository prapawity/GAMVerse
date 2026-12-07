/**
 * Height a prop keeps after a quarter turn in the props editor, or null when the turn is refused.
 * A floor prop stays on the floor even if its turned footprint now overlaps a table (a chair turned next
 * to a desk must not jump onto it); a prop on a table/shelf stays on it, and the turn is refused when the
 * turned footprint no longer fits there.
 */
export function rotatedPropElevation(previousElevationM: number | undefined, support: { elevation: number } | null | undefined): number | null {
  const wasElevated = (previousElevationM ?? 0) > 0.001;
  if (!wasElevated) return 0;
  return support ? support.elevation : null;
}
