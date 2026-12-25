import type { Vector3 } from "three";
import type { MapGround3d } from "./mapGround3d";
import type { PaintedLight } from "./paintedLight";

type PaintedMap = { ground: Pick<MapGround3d, "update"> | null; light: Pick<PaintedLight, "followHaze" | "followShadows"> | null };

/** Moves what depends on the view, for each 3D frame that is drawn. The camera can look at a place far from one's own person. */
export function followView({ ground, light }: PaintedMap, lookTarget: Vector3, camera: Vector3, shadowsDue: boolean): void {
  ground?.update(lookTarget.x, lookTarget.z);
  light?.followHaze(camera);
  if (shadowsDue) light?.followShadows(lookTarget, camera);
}
