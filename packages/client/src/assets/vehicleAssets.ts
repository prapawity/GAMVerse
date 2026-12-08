import { ROOM_PROP_CATALOG } from "@gammyverse/shared";

const CATALOG_VEHICLES = new Map(ROOM_PROP_CATALOG.flatMap((item) => item.vehicleId ? [[item.vehicleId, item] as const] : []));

/** Vehicles draw as in-house hover box models (assets/boxModels); only their display names live here. */
export function vehicleLabel(vehicleId: string): string {
  return CATALOG_VEHICLES.get(vehicleId)?.label
    ?? vehicleId.replace(/^(vehicle|car|kenney-editor-car-kit)-/, "").replaceAll("-", " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}
