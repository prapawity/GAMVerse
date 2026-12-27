import { showChairTool } from "./chairTravel";
import type { FrameRoom } from "./frameRoom";
import type { FrameState } from "./frameState";
import { barAct, type Step } from "./nextStep";

type DockState = Pick<FrameState, "me" | "open" | "map" | "matters"> & { inTalk: boolean };

/** These first steps share the compact wording in the phone dock and the narrow desktop bar. */
export function idleDoor(step: Step) {
  const wish = step.main?.wish;
  return step.id === "none" && wish?.[0] === "open" && (wish[1] === "desks" || wish[1] === "invite") ? wish[1] : null;
}
export const idleShortWord = (door: NonNullable<ReturnType<typeof idleDoor>>) => door === "desks" ? "desk.chooseShort" : "invite.short";

/** The bar may still be showing an earlier sentence. Only suppress a shortcut
 * when that action is actually available on the card or in the bar. */
export function dockTools({ me, open, map, matters, inTalk }: DockState, { phone, low }: Pick<FrameRoom, "phone" | "low">, card: Step | null, bar: Step | null) {
  const offered = [card?.main?.wish[0], !phone && !inTalk && bar ? barAct(bar, open)?.wish[0] : undefined];
  return {
    desk: me.hasDesk && !me.atDesk && !open && !(phone && low) && !offered.includes("goToMyDesk"),
    chair: showChairTool(matters) && !offered.includes("setChairRide") ? map.chairRide : null,
    above: map.view !== "2d" && open !== "menu",
    toys: map.view !== "2d",
  };
}
