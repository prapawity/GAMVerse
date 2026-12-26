import type { RoomLayoutFloor } from "../roomLayout.js";
import { EARTH } from "./outdoors/groundWork.js";

/** Recognise the village's ways, bridges, stairs and entrances in a saved layout.
 * The river bank and indoor rugs can have the same surface as a road. */
export function isVillagePathFloor(floor: RoomLayoutFloor): boolean {
  if (floor.id.startsWith("ground-")) {
    return floor.look === "paving" || floor.look === "cobbles" || floor.look === "deck"
      || (floor.look === "slabs" && !!floor.steps)
      || (floor.look === EARTH[0] && floor.color === EARTH[1]);
  }
  return /^(?:garden-way-\d+|river-path-[ew]\d+|team-\d+-table-entry|.+-front-rug\d+)$/.test(floor.id)
    && (floor.look === "paving" || floor.look === "cobbles" || floor.look === "sand");
}
