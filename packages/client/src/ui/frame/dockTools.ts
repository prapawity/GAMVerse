import type { FrameRoom } from "./frameRoom";
import type { FrameState } from "./frameState";
import { barAct, type Step } from "./nextStep";

type DockState = Pick<FrameState, "me" | "open" | "map" | "matters"> & { inTalk: boolean };

/** Only the first invitation needs a floating shortcut. */
export function idleDoor(step: Step) {
  const wish = step.main?.wish;
  return step.id === "none" && wish?.[0] === "open" && wish[1] === "invite" ? wish[1] : null;
}

/** The bar may still be showing an earlier sentence. Only suppress a shortcut
 * when that action is actually available on the card or in the bar. */
export function dockTools({ me, open, map, inTalk }: DockState, { phone }: Pick<FrameRoom, "phone" | "low">, card: Step | null, bar: Step | null) {
  const offered = [card?.main?.wish[0], !phone && !inTalk && bar ? barAct(bar, open)?.wish[0] : undefined];
  return {
    desk: me.hasDesk && !me.atDesk && !open && !offered.includes("goToMyDesk"),
    viewPicker: map.has3d || map.view !== "2d",
    weapons: map.view === "eyes",
    followFacing: map.view === "3d" ? map.behindMe : null,
  };
}
