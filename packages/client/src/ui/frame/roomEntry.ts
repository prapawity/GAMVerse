import type { BookableRoom, PanelName, Place } from "./frameState";
export type RoomsTab = "book" | "walk";

/** A phone's first menu entry reaches the paired village destinations. Earlier offices keep their booking entry. */
export function phoneRoomsEntry(phone: boolean, places: readonly Place[]): RoomsTab | null {
  return phone ? places.some(place => place.teamNumber !== undefined) ? "walk" : "book" : null;
}
/** Entry intent belongs to this opening only. Ordinary booking and appointment links always start with booking. */
export function panelEntry(panel: PanelName | null, tab: RoomsTab = "book"): { panel: PanelName | null; roomsStart: RoomsTab } {
  return { panel, roomsStart: panel === "rooms" ? tab : "book" };
}

/** Team meeting rooms come first on small paired villages. Shared rooms remain in their existing order. */
export function compactBookingOrder(rooms: readonly BookableRoom[], places: readonly Place[], narrow: boolean): readonly BookableRoom[] | null {
  if (!narrow || !places.some(place => place.teamNumber !== undefined)) return null;
  const numbers = new Map(places.flatMap(place => place.kind === "meeting" && place.teamNumber !== undefined ? [[place.id, place.teamNumber] as const] : []));
  return [...rooms].sort((a,b) => {
    const first = numbers.get(a.id), second = numbers.get(b.id);
    return first === undefined ? second === undefined ? 0 : 1 : second === undefined ? -1 : first-second;
  });
}
