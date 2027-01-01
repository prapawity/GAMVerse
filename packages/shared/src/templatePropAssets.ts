import { activityFeature } from "./activityFeatures.js";
import { TEMPLATE_PROP_ASSETS } from "./templatePropAssets.generated.js";
import { LEGACY_TRANSPORTERS, TRANSPORTERS } from "./transporters.js";

const referencedAssets = new Set(TEMPLATE_PROP_ASSETS);
const legacyTransporters = new Set(LEGACY_TRANSPORTERS.map(item => item.id));
const mounts = new Set<string>(TRANSPORTERS.map(item => item.id));

/** Limits new placement menus. Catalog lookup still supports every saved prop. */
export function isTemplatePropAsset(asset: string): boolean {
  return !legacyTransporters.has(asset) && (activityFeature(asset) !== undefined || mounts.has(asset) || referencedAssets.has(asset));
}
