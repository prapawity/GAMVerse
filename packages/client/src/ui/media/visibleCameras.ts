/** More faces than this are not decoded at once; whoever spoke last is among them. */
export const MAX_VISIBLE_CAMERAS = 12;
export type CameraCandidate = { key: string; lastSpokeAtMs: number };

/**
 * Which cameras to show, in which place. People keep their place, so the picture does not jump while somebody talks.
 * Only when there are more cameras than places does a hidden speaker take the place of whoever was silent the longest.
 */
export function chooseVisibleCameras(cameras: readonly CameraCandidate[], previous: readonly string[], pinned: string | null = null, max = MAX_VISIBLE_CAMERAS): string[] {
  const byKey = new Map(cameras.map(camera => [camera.key, camera]));
  const visible = previous.filter(key => byKey.has(key)).slice(0, max);
  const hidden = cameras.filter(camera => !visible.includes(camera.key)).sort((a, b) => rank(b) - rank(a));
  function rank(camera: CameraCandidate) { return camera.key === pinned ? Infinity : camera.lastSpokeAtMs; }
  for (const camera of hidden) {
    if (visible.length < max) { visible.push(camera.key); continue; }
    const quietest = visible.reduce((worst, key, index) => rank(byKey.get(key)!) < rank(byKey.get(visible[worst]!)!) ? index : worst, 0);
    if (rank(byKey.get(visible[quietest]!)!) >= rank(camera)) break;
    visible[quietest] = camera.key;
  }
  return visible;
}

/** Columns that make the tiles as large as possible on a wide stage; on a tie side by side wins. */
export function gridColumns(count: number): number {
  let best = 1; let bestWidth = 0;
  for (let columns = 1; columns <= count; columns++) {
    // Tiles and stage are both 16:9, so rows limit the width just as columns do.
    const width = Math.min(1 / columns, 1 / Math.ceil(count / columns));
    if (width >= bestWidth) { best = columns; bestWidth = width; }
  }
  return best;
}
