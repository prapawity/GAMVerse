import { propPlacementIssue, seatUnreachable, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { sayNow } from "../words/sayNow";
import type { PlacementFeedback } from "./officePropTransforms";

export type PlacementPerson = { x: number; z: number; presence?: string; hasDetailedPosition?: boolean; sittingPropId?: string; vehicleId?: string };
/** Read people at the check, but retain the render's geometry. Messages resolve their language in the original microtask. */
export function createPlacementFeedback(layout: RoomLayout | null, players: () => Iterable<readonly [string, PlacementPerson]>, ownSession: () => string | null,
  setError: (text: string | null) => void, later: (callback: () => void) => void = callback => queueMicrotask(callback)): PlacementFeedback {
  return {
    warn(prop: RoomLayoutProp, draft: readonly RoomLayoutProp[]) {
      if (!layout || !seatUnreachable(prop, { props: [...draft], walls: layout.walls, doors: layout.doors, zones: layout.zones })) return;
      later(() => setError(sayNow("editor.noSeatWay")));
    },
    refused(prop: RoomLayoutProp, draft: readonly RoomLayoutProp[]) {
      if (!layout) return false;
      const people = [...players()].filter(([id, person]) => id !== ownSession() && person.presence === "online" && person.hasDetailedPosition && !person.sittingPropId && !person.vehicleId).map(([, person]) => person);
      const issue = propPlacementIssue(prop, { props: [...draft], walls: layout.walls, doors: layout.doors, zones: layout.zones, people });
      later(() => setError(issue && sayNow(`editor.not.${issue}`)));
      return Boolean(issue);
    },
  };
}
