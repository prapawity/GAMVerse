import { TRANSPORTERS, isCreatureMount, transporterKind } from "@gammyverse/shared";
/** Creature backs share a 1.04 m saddle top. Avatar seated hips are 0.45 m above its root. */
const CREATURE_RIDER_ROOT_M = 0.59;
const articulatedIds = new Set<string>(TRANSPORTERS.map(t => t.id));
export function isAnimatedTransporter(id: string | undefined): boolean { return !!id && articulatedIds.has(id); }
// A full-size seated head would intersect the rotor, upper wing or airship envelope.
const enclosedCockpits = new Set(["aircraft-airship", "aircraft-helicopter", "aircraft-biplane"]);
export function creatureDriverVisible(id: string | undefined): boolean {
  return !!id && isAnimatedTransporter(id) && !enclosedCockpits.has(id);
}
/** Static parked vehicles do not force 2D repaints merely because an idle clock advances. */
export function vehicleIdleMotion(id: string): boolean { return isCreatureMount(id) || ["aircraft-propeller", "aircraft-biplane", "aircraft-helicopter"].includes(id); }
export function creatureRiderHeightM(id: string | undefined): number {
  if (!id || !isAnimatedTransporter(id)) return 0;
  if (isCreatureMount(id)) return CREATURE_RIDER_ROOT_M;
  if (transporterKind(id) === "motorcycle") return .23;
  if (transporterKind(id) === "car") return id === "car-explorer-pickup" ? .36 : .23;
  return id === "aircraft-airship" ? .02 : .2;
}
