import { shortestAngleDelta } from "@gammyverse/shared";

// While somebody is walked by the office ("Go to", following, back to the own desk) the look turns into the way.
// Gliding sideways or backwards is what makes people dizzy.

/** Calm enough for people who get dizzy: a quarter turn takes more than a second. */
export const WAY_TURN_RAD_PER_S = 1.3;
/** Slower than this is no walk but the end of one. */
const WALKING_M_PER_S = 0.8;
/** The own steps have to be over for this long: a soft stop is no automatic walk. */
const AFTER_KEYS_S = 0.6;
const SMOOTH_S = 0.18, SMALL_TURN_RAD = 0.1, NEW_PLACE_M = 2;
type Point = { x: number; z: number };

/** Finds the way of an automatic walk. Whoever turns by hand looks where they want until this walk is over. */
export class WalkingWay {
  private last: Point | null = null;
  private speed: Point = { x: 0, z: 0 };
  private sinceKeysS = 0;
  private byHand = false;

  reset(): void { this.last = null; this.speed = { x: 0, z: 0 }; this.sinceKeysS = 0; this.byHand = false; }

  /** The hand turned the look. */
  leaveAlone(): void { this.byHand = true; }

  /** Where to look now, or null when nothing should turn the look. */
  step({ x, z }: Point, keysHeld: boolean, yawRad: number, deltaS: number): number | null {
    const last = this.last;
    this.last = { x, z };
    this.sinceKeysS = keysHeld ? 0 : this.sinceKeysS + deltaS;
    if (!last || deltaS <= 0 || Math.hypot(x - last.x, z - last.z) > NEW_PLACE_M) return null;
    const share = 1 - Math.exp(-deltaS / SMOOTH_S);
    this.speed = { x: this.speed.x + ((x - last.x) / deltaS - this.speed.x) * share, z: this.speed.z + ((z - last.z) / deltaS - this.speed.z) * share };
    if (Math.hypot(this.speed.x, this.speed.z) < WALKING_M_PER_S) { this.byHand = false; return null; }
    if (this.byHand || this.sinceKeysS < AFTER_KEYS_S) return null;
    const way = Math.atan2(-this.speed.x, -this.speed.z);
    return Math.abs(shortestAngleDelta(yawRad, way)) > SMALL_TURN_RAD ? way : null;
  }
}
