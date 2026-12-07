// Draw-order help for people in the 2D scene (layering rules M2 and W3 in PROJECT_DOCS.md "2D layering"). Props and
// walls sort by their near (south) edge, which is right for small things but wrong for deep ones: a person standing
// beside a bed or a long partition, with no left–right overlap, would be drawn under it and lose their head to its top.
// Such a person is lifted to just past the deep object's near edge, so they draw over it.
export type DeepObstacle = { left: number; right: number; far: number; near: number };

/** Objects deeper than this (metres, along z) count as deep. */
export const DEEP_OBSTACLE_MIN_DEPTH_M = 1;
/** Half a person's drawn width, and how far to the side an obstacle can still overlap their sprite. */
const PERSON_HALF_WIDTH_M = 0.3;
const SIDE_REACH_M = 1.2;

export function actorSortDepth(actor: { x: number; z: number }, obstacles: readonly DeepObstacle[]): number {
  let depth = actor.z;
  for (const o of obstacles) {
    if (actor.z < o.far || actor.z >= o.near) continue;
    const left = actor.x - PERSON_HALF_WIDTH_M, right = actor.x + PERSON_HALF_WIDTH_M;
    const beside = right <= o.left ? o.left - right : left >= o.right ? left - o.right : -1;
    if (beside >= 0 && beside <= SIDE_REACH_M) depth = Math.max(depth, o.near + 1e-3);
  }
  return depth;
}
