import { campusWorldFromConfig, movePlayer, zoneAtWithExitMargin, type Position, type RoomLayout, type WorldConfig } from "@gammyverse/shared";

/** The office tells the own place 20 times a second while one walks. After this long without news the line is held up. */
export const BRIDGE_AFTER_MS = 80;
/** Never longer than this without news. The office itself stops a silent walker after 450 ms. */
export const BRIDGE_LIMIT_MS = 500;
/** The pace is measured over this time, so that news arriving all at once is not taken for a sprint. */
const PACE_WINDOW_MS = 250;
const PACE_MIN_SPAN_MS = 90;

type Walker = Position & { vehicleId?: string; sittingPropId?: string };
type Seen = Position & { atMs: number };

/**
 * On a line that loses packets the news of the own place stops for a moment and then comes all at once, and the own
 * figure would stop and jump. While the same keys are held it goes on in the last direction, with the shared collision
 * rules and not into another room. This changes only the picture: the office decides, and its next word counts.
 */
export class OwnWalkBridge {
  private seen: Seen[] = [];
  private pace: Position = { x: 0, z: 0 };
  private keys = "";
  private keysAtNews = "";
  private shown: Position | null = null;
  private stepAtMs = 0;
  private people: unknown;
  /** The office told about others but not about this person: they stand, for example because their keys are held up. */
  private stands = false;
  private world: { of: RoomLayout; config: WorldConfig } | undefined;

  /** The people to draw. `people` is a new map after every word of the office. Returns the same map, or a copy with the own figure further on, never faster than `topSpeedMps`. */
  frame<Person extends Walker>(people: ReadonlyMap<string, Person>, ownId: string | null, keys: ReadonlySet<string>, walking: boolean, layout: RoomLayout | null, nowMs: number, topSpeedMps: number): ReadonlyMap<string, Person> {
    const own = ownId ? people.get(ownId) : undefined;
    if (!ownId || !own) { this.seen = []; this.shown = null; return people; }
    this.keys = walking ? [...keys].sort().join() : "";
    const last = this.seen.at(-1);
    const told = people !== this.people;
    this.people = people;
    if (!last || last.x !== own.x || last.z !== own.z) { this.news(own, nowMs); return people; }
    this.stands ||= told && nowMs - last.atMs >= BRIDGE_AFTER_MS;
    if (this.stands) return people;
    const place = own.vehicleId || own.sittingPropId || !layout ? null : this.goOn(last, layout, nowMs, topSpeedMps);
    return place ? new Map(people).set(ownId, { ...own, x: place.x, z: place.z }) : people;
  }

  private news({ x, z }: Position, nowMs: number) {
    this.seen = [...this.seen.filter(({ atMs }) => nowMs - atMs <= PACE_WINDOW_MS), { x, z, atMs: nowMs }];
    const first = this.seen[0]!, spanMs = nowMs - first.atMs;
    if (this.keys !== this.keysAtNews) this.pace = { x: 0, z: 0 };
    if (spanMs >= PACE_MIN_SPAN_MS) this.pace = { x: (x - first.x) / spanMs * 1000, z: (z - first.z) / spanMs * 1000 };
    this.keysAtNews = this.keys;
    this.shown = null;
    this.stands = false;
  }

  private goOn(last: Seen, layout: RoomLayout, nowMs: number, topSpeedMps: number): Position | null {
    const silentMs = nowMs - last.atMs;
    if (silentMs < BRIDGE_AFTER_MS || silentMs > BRIDGE_LIMIT_MS) { this.shown = null; return null; }
    const from = this.shown ?? last, sinceMs = nowMs - (this.shown ? this.stepAtMs : last.atMs);
    // Other keys or none: the figure waits where it is shown, and does not walk back to the last news.
    if (!this.keys || this.keys !== this.keysAtNews) return this.shown;
    // Held-up news comes in bunches: a long way in a short time. Nobody is faster than the office lets them walk.
    const speedMps = Math.min(topSpeedMps, Math.hypot(this.pace.x, this.pace.z));
    if (speedMps < 0.5) return this.shown;
    const next = movePlayer(from, { ...this.pace, sprint: false }, sinceMs / 1000, { ...this.worldOf(layout), movementSpeed: speedMps });
    const room = (place: Position) => zoneAtWithExitMargin(place, layout.zones)?.id;
    if (room(next) !== room(last)) return this.shown;
    this.shown = { x: next.x, z: next.z };
    this.stepAtMs = nowMs;
    return this.shown;
  }

  /** Built at the first held-up line only, and again after a change of the map. */
  private worldOf(layout: RoomLayout) {
    if (this.world?.of !== layout) this.world = { of: layout, config: campusWorldFromConfig({ version: 1, layout }) };
    return this.world.config;
  }
}
