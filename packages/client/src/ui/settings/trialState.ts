import type { TrialListener } from "../office/deviceTrial";
import { deviceFault, NO_FAULTS, type DeviceFaults } from "./deviceState";

/** What a trial of mic and camera has shown so far. The settings page and the settings inside the office follow it with the same rules. */
export interface TrialState {
  readonly trying: boolean;
  /** The mic hears something now; without that a level would say "I hear nothing" about a mic that is not open. */
  readonly micOpen: boolean;
  readonly faults: DeviceFaults;
  /** Counts the checks, so that the same answer is read out again. */
  readonly tries: number;
}
export const NOT_TRIED: TrialState = { trying: false, micOpen: false, faults: NO_FAULTS, tries: 0 };

/** Something of the trial still runs, so there is something to stop. */
export const trialRuns = ({ trying, faults }: TrialState): boolean => trying && !(faults.mic && faults.camera);

interface TrialPlace {
  change(next: (now: TrialState) => TrialState): void;
  picture(stream: MediaStream | null): void;
  level(level: number): void;
  /** A device has opened: only now the browser tells the names of all of them. */
  opened(): void;
}
/** A fault stays until its own device works or the trial ends, so nothing jumps while somebody checks again. */
export function trialListener({ change, picture, level, opened }: TrialPlace): TrialListener {
  const works = (device: keyof DeviceFaults) => { change((now) => ({ ...now, faults: { ...now.faults, [device]: null } })); opened(); };
  return {
    trying: (trying) => change((now) => trying ? { ...now, trying, tries: now.tries + 1 } : { ...now, trying, faults: NO_FAULTS }),
    picture: (stream) => { picture(stream); if (stream) works("camera"); },
    micOpen: (micOpen) => { change((now) => ({ ...now, micOpen })); if (micOpen) works("mic"); },
    level,
    failed: (device, cause) => change((now) => ({ ...now, faults: { ...now.faults, [device]: deviceFault(device, cause) } })),
  };
}
