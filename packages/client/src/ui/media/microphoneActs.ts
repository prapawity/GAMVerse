import type { MicrophoneCare } from "./microphoneCare";
import type { MicrophoneAct } from "./microphoneNotice";

export interface MicrophoneActions {
  turn(on: boolean): unknown;
  /** Uses another microphone. It does not switch it on. */
  use(deviceId: string): Promise<void>;
  openSettings(): void;
}

/** What the presses beside a notice about the own microphone do. Only the two whose words say so switch it on. */
export function microphoneActs(care: Pick<MicrophoneCare, "facts" | "pressedOff" | "endOffer">, { turn, use, openSettings }: MicrophoneActions): (act: MicrophoneAct) => void {
  const useFound = async (): Promise<boolean> => {
    const id = care.facts().found?.id;
    if (!id) return false;
    try { await use(id); return true; }
    catch (cause) { console.warn("Could not use the new microphone.", cause); openSettings(); return false; }
    finally { care.endOffer(); }
  };
  // Also when it does not look on: it may be opening at this moment, and the press on off has to win.
  const stayOff = () => { care.pressedOff(); turn(false); };
  const acts: Record<MicrophoneAct, () => void> = {
    turnOn: () => void turn(true),
    turnOnWith: () => void useFound().then(used => { if (used) turn(true); }),
    use: () => void useFound(),
    choose: openSettings,
    leaveOff: stayOff,
    keepOther: () => { const { stopped } = care.facts(); care.endOffer(); if (stopped) stayOff(); },
  };
  return act => acts[act]();
}
