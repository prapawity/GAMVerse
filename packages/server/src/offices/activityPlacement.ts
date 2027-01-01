import { activityFeature, type RoomLayoutProp } from "@gammyverse/shared";
import type { PlatformFeatureFlags } from "../infra/platformFeatures.js";

/** Keep saved courts when a switch is off. Only a map editor may change their placement. */
export async function checkActivityPlacement(
  before: readonly RoomLayoutProp[], after: readonly RoomLayoutProp[], role: string,
  readFlags: () => Promise<PlatformFeatureFlags>,
) {
  const previous = new Map(before.filter(p => activityFeature(p.asset)).map(p => [p.id, p]));
  let flags: PlatformFeatureFlags | undefined;
  const checkEditor = async () => {
    if (!["owner", "admin", "maintainer"].includes(role)) throw new Error("Only map editors can change activities.");
    flags ??= await readFlags();
    if (!flags.mapEditing) throw new Error("Map editing is disabled.");
    return flags;
  };
  for (const prop of after) {
    const key = activityFeature(prop.asset);
    if (!key) continue;
    const old = previous.get(prop.id);
    previous.delete(prop.id);
    if (prop.interaction || prop.elevation) throw new Error("Activities must be placed directly on the ground without a custom interaction.");
    if (old && old.asset === prop.asset && old.x === prop.x && old.z === prop.z && old.rotation === prop.rotation) continue;
    if (!(await checkEditor())[key]) throw new Error("This activity is disabled.");
  }
  if (previous.size) await checkEditor();
}
