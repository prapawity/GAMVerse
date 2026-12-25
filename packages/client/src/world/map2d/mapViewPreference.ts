import { MAP2D_VIEW_STORAGE_KEY } from "./constants";

export type MapView = "2d" | "3d";

/** The view in which an office opens: the 2D map, unless this person chose 3D the last time. */
export function openingMapView(): MapView {
  try { return localStorage.getItem(MAP2D_VIEW_STORAGE_KEY) === "3d" ? "3d" : "2d"; }
  catch { return "2d"; }
}

export function rememberMapView(view: MapView): void {
  try { localStorage.setItem(MAP2D_VIEW_STORAGE_KEY, view); }
  catch { /* Without storage the choice lasts until the page closes. */ }
}
