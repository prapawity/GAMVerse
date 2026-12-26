import {
  canPlaceFromShelf,
  roomPropDefinition,
  villageObjectPriority,
  type RoomLayoutProp,
} from "@gammyverse/shared";
import type { Language } from "../../settings/personSettings";
import { thingName } from "../office/thingNames";

/** An interaction is the durable evidence of a customized object; its body and URL never enter the shelf's presentation. */
export function villageShelfRows(
  items: readonly RoomLayoutProp[],
  language: Language,
  unknownName: string,
  search: string,
) {
  const query = search.trim().normalize("NFC").toLocaleLowerCase();
  return items
    .map((prop, index) => {
      const definition = roomPropDefinition(prop.asset),
        label = definition ? thingName(definition, language) : unknownName;
      const candidate = prop.interaction?.title;
      const rawTitle = typeof candidate === "string" ? candidate.trim() : "";
      // Some older links used their URL as their title. Keep it private just as the URL field itself.
      const title =
        /\b(?:[a-z][a-z\d+.-]*:\/\/|mailto:|data:)|(?:^|\s)www\./i.test(
          rawTitle,
        )
          ? ""
          : rawTitle;
      const placeable = canPlaceFromShelf(prop),
        priority = villageObjectPriority(prop);
      const visibleAsset = /:\/\/|(?:^|\s)www\./i.test(prop.asset)
        ? ""
        : prop.asset;
      return {
        prop,
        definition,
        label,
        title,
        visibleAsset,
        placeable,
        displayName: title ? `${label} · ${title}` : label,
        priority,
        index,
      };
    })
    .filter((row) =>
      `${row.label} ${row.title} ${row.prop.asset} ${row.prop.id}`
        .normalize("NFC")
        .toLocaleLowerCase()
        .includes(query),
    )
    .sort(
      (first, second) =>
        first.priority - second.priority || first.index - second.index,
    );
}
