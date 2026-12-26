import { duplicatePosition, ROOM_PROP_CATALOG, spawnProblem, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { selectedPropIds, selectProp, selectProps, type PropSelection } from "../propSelection";
import { sayNow } from "../words/sayNow";
import { EMPTY_HAND, planSet, type InHand } from "./placeSet";
import { clampPropPoint, moveBuilding, moveFurniture, placeBuilding, placeFurniture, rotateBuilding, rotateFurniture, type MapDimensions, type PlacementFeedback, type PropPoint } from "./officePropTransforms";

export type ChangeDraft<T> = (next: T | ((current: T) => T)) => void;
export type SelectPrimary = (next: string | null | ((current: string | null) => string | null)) => void;
export type EditingSnapshot = {
  layout: RoomLayout | null; dimensions: MapDimensions; draft: RoomLayoutProp[];
  selection: PropSelection; inHand: InHand; hasOffice: boolean;
};
export type EditingBindings = {
  changeFurniture: ChangeDraft<RoomLayoutProp[]>; changeMap: ChangeDraft<RoomLayout>;
  selectPrimary: SelectPrimary; selectExtra(ids: readonly string[]): void; setInHand(value: InHand): void;
  setError(text: string | null): void; setMapError(text: string | null): void; clearMapTool(): void;
  feedback: PlacementFeedback; newId?(kind: "prop" | "map-building"): string;
};
/** Each render keeps its own geometry and selection snapshot. Only functional draft updates read newer work. */
export function createOfficeEditingCommands(snapshot: EditingSnapshot, bindings: EditingBindings) {
  const { layout, dimensions, draft, selection, inHand, hasOffice } = snapshot;
  const { changeFurniture, changeMap, selectPrimary, selectExtra, setInHand, setError, setMapError, clearMapTool, feedback } = bindings;
  const newId = bindings.newId ?? ((kind: "prop" | "map-building") => `${kind}-${crypto.randomUUID()}`);
  const placingSet = inHand.set;
  const duplicateOfficeProp = (id: string) => {
    const source = draft.find(prop => prop.id === id);
    if (!source || !layout) return;
    const spot = duplicatePosition(source, { props: draft, walls: layout.walls, doors: layout.doors, zones: layout.zones });
    if (!spot) { setError(sayNow("editor.noCopyRoom")); return; }
    const copy: RoomLayoutProp = { ...source, id: newId("prop"), x: spot.x, z: spot.z };
    changeFurniture(current => [...current, copy]);
    selectPrimary(copy.id);
    setError(null);
  };
  const placingSetPlan = (at: { x: number; z: number }) => placingSet && layout ? planSet(placingSet.id, placingSet.quarter, at, { ...layout, props: draft }, () => newId("prop")) : null;
  const choosePlacement = (next: InHand) => { setInHand(next); setError(null); };
  const placeOfficeSet = (at: { x: number; z: number }) => {
    const plan = placingSetPlan(at);
    if (!plan) return;
    setError(plan.refused);
    if (plan.refused) return;
    changeFurniture(current => [...current, ...plan.props]);
    choosePlacement(EMPTY_HAND);
  };
  const placeOfficeProp = (asset: RoomLayoutProp["asset"], position: PropPoint) => {
    const definition = ROOM_PROP_CATALOG.find(item => item.asset === asset);
    if (!definition) return;
    const id = newId("prop"), point = clampPropPoint(definition, position, dimensions);
    changeFurniture(current => placeFurniture(current, definition, id, point, feedback));
    selectPrimary(id);
  };
  const placeMapBuilding = (asset: RoomLayoutProp["asset"], position: PropPoint) => {
    const definition = ROOM_PROP_CATALOG.find(item => item.asset === asset && (item.editorRole === "building-prefab" || item.editorRole === "map-component"));
    if (!definition) return;
    const id = newId("map-building"), point = clampPropPoint(definition, position, dimensions);
    changeMap(current => placeBuilding(current, definition, id, point));
    selectPrimary(id);
  };
  const moveOfficeProp = (id: string, position: PropPoint) => {
    const group = selectedPropIds(selection);
    changeFurniture(current => moveFurniture(current, group, id, position, feedback));
  };
  const rotateOfficeProp = (id: string) => changeFurniture(current => rotateFurniture(current, id, dimensions, feedback.refused));
  const moveMapBuilding = (id: string, position: PropPoint) => changeMap(current => moveBuilding(current, id, position));
  const rotateMapBuilding = (id: string) => changeMap(current => rotateBuilding(current, id, dimensions));
  const deleteMapBuilding = (id: string) => {
    changeMap(current => ({ ...current, props: current.props.filter(prop => prop.id !== id) }));
    selectPrimary(current => current === id ? null : current);
  };
  const selectMapItem = (id: string | null, options?: { additive?: boolean }) => {
    const next = selectProp(selection, id, Boolean(options?.additive));
    selectPrimary(next.primary); selectExtra(next.extra);
  };
  const selectMapItems = (ids: readonly string[], options?: { additive?: boolean }) => {
    const next = selectProps(selection, ids, Boolean(options?.additive));
    selectPrimary(next.primary); selectExtra(next.extra);
  };
  const deleteOfficeProp = (id: string) => {
    changeFurniture(current => current.filter(prop => prop.id !== id));
    selectPrimary(current => current === id ? null : current);
  };
  const saveMapSpawnPoint = (position: { x: number; z: number }) => {
    if (!hasOffice || !layout) return;
    const next = { ...layout, spawnPoint: position }, problem = spawnProblem(next);
    setMapError(problem);
    if (problem) return;
    changeMap(next);
    clearMapTool();
  };
  return { duplicateOfficeProp, placingSetPlan, choosePlacement, placeOfficeSet, placeOfficeProp, placeMapBuilding, moveOfficeProp, rotateOfficeProp,
    moveMapBuilding, rotateMapBuilding, deleteMapBuilding, selectMapItem, selectMapItems, deleteOfficeProp, saveMapSpawnPoint };
}
