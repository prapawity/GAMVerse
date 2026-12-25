import type { RoomPropDefinition } from "./roomPropTypes.js";

const indexByCatalog = new WeakMap<readonly RoomPropDefinition[], ReadonlyMap<string, RoomPropDefinition>>();

/**
 * The definitions of a catalogue by asset name, built once per catalogue. The library holds thousands of
 * objects and an office thousands of props, so a search through the list for every prop is far too slow.
 * When a name is there twice the first one counts, as with Array.find.
 */
export function propDefinitionsByAsset(catalog: readonly RoomPropDefinition[]): ReadonlyMap<string, RoomPropDefinition> {
  const known = indexByCatalog.get(catalog);
  if (known) return known;
  const index = new Map<string, RoomPropDefinition>();
  for (const definition of catalog) if (!index.has(definition.asset)) index.set(definition.asset, definition);
  indexByCatalog.set(catalog, index);
  return index;
}
