import { boxModelFor, loadBoxModelGeometry } from "../../assets/boxModels/boxModels";
import { isCivicForestThicket, loadCivicForestThicket } from "../civicForest";
import type { LegacyPropLoader, PropModels } from "./mapPropVisualState";

/** Keep the existing box/forest/legacy loaders and their promise/error timing. */
export function propModelLoads(loadObjModel: LegacyPropLoader): PropModels {
  return { boxModelFor, loadBoxModelGeometry, loadObjModel,
    loadProp(prop, loaded, failed) {
      if (isCivicForestThicket(prop)) void loadCivicForestThicket(prop.width, prop.depth).then(loaded).catch(failed);
      else loadObjModel(prop.asset, loaded, failed);
    },
  };
}
