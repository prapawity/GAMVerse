import { activityFeature, TEMPLATE_SPORT_ASSETS } from "@gammyverse/shared";
import type { PlatformFeatures } from "./platformFeatureSwitch";

export function disabledTemplateSports(features: PlatformFeatures | null): readonly string[] {
  return TEMPLATE_SPORT_ASSETS.filter(asset => {
    const feature = activityFeature(asset);
    return !features?.mapEditing || !feature || features[feature] !== true;
  });
}
