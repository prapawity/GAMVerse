import type { RoomLayout } from "@gammyverse/shared";
import type { Map2dDecoration } from "./map2dDynamicLayer";
import { MAP2D_VERTICAL_LIFT_RATIO, type Map2dPoint, type Map2dProjection } from "./map2dProjection";

import type { Map2dPresentation } from "./map2dPresentation";
import type { Offset } from "../controls/freeMiddle";
import type { DomeEntry } from "../proximityGroupShape";

type FrameInputs = {
  presentation?: Map2dPresentation;
  layout: RoomLayout | null;
  configVersion: number;
  widthM: number;
  depthM: number;
  view: "2d" | "3d";
  localId: string | null;
  authoritativeLocal?: Map2dPoint;
  following?: boolean;
  destination?: Map2dPoint | null;
  speaking: ReadonlySet<string>;
  decorations: readonly Map2dDecoration[];
  nowMs: number;
  proximityDomes?: readonly DomeEntry[];
};
/**
 * While following, the middle of the view is where the own person is drawn: on a hill that is further up the screen. `aside` (px) moves
 * the person from there into the middle of what a panel leaves free.
 */
export function writeMap2dFollowProjection(output: Map2dProjection, input: Map2dProjection,
  following: boolean, local: (Map2dPoint & { renderElevationM?: number }) | undefined, aside?: Offset): void {
  const followed = following ? local : undefined, center = followed ?? input.center;
  const liftedM = followed ? (output.heightAt?.(followed.x, followed.z) ?? 0) + (followed.renderElevationM ?? 0) : 0;
  output.center.x = center.x - (followed && aside ? aside.x / input.pxPerM : 0);
  output.center.z = center.z - liftedM * MAP2D_VERTICAL_LIFT_RATIO - (followed && aside ? aside.y / input.pxPerM : 0);
  output.pxPerM = input.pxPerM;
  output.widthPx = input.widthPx;
  output.heightPx = input.heightPx;
  output.dpr = input.dpr;
}
function sameProjection(a: Map2dProjection, b: Map2dProjection): boolean {
  return a.center.x === b.center.x && a.center.z === b.center.z && a.pxPerM === b.pxPerM &&
    a.widthPx === b.widthPx && a.heightPx === b.heightPx && a.dpr === b.dpr;
}
function sameSpeaking(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const name of a) if (!b.has(name)) return false;
  return true;
}
function sameDecoration(a: Map2dDecoration, b: Map2dDecoration): boolean {
  return a.sessionId === b.sessionId && a.text === b.text && a.expiresAtMs === b.expiresAtMs;
}
/** Moving pictures of people change 12 times a second, however fast the screen is. */
export const SPRITE_REDRAW_INTERVAL_MS = 1000 / 12;
export const spriteRedrawDue = (moving: boolean, nowMs: number, lastDrawMs: number): boolean => moving && nowMs - lastDrawMs >= SPRITE_REDRAW_INTERVAL_MS;

export class Map2dFrameChanges {
  private invalidated = true;
  private readonly projection: Map2dProjection = { center: { x: 0, z: 0 }, pxPerM: 0, widthPx: 0, heightPx: 0, dpr: 1 };
  private presentation: Map2dPresentation | undefined;
  private layout: RoomLayout | null = null;
  private configVersion = 0;
  private widthM = 0;
  private depthM = 0;
  private view: "2d" | "3d" = "2d";
  private localId: string | null = null;
  private authoritativeX: number | undefined;
  private authoritativeZ: number | undefined;
  private following = false;
  private staticRevision = 0;
  private portraitRevision = 0;
  private destinationX: number | undefined;
  private destinationZ: number | undefined;
  private readonly domeEntries: Array<{ key: string; own: boolean; x: number; z: number; radius: number }> = [];
  private readonly speaking = new Set<string>();
  readonly activeDecorations: Map2dDecoration[] = [];
  invalidate(): void { this.invalidated = true; }
  private sceneChanged(input: FrameInputs): boolean {
    const changed = this.presentation !== input.presentation || this.layout !== input.layout || this.configVersion !== input.configVersion ||
      this.widthM !== input.widthM || this.depthM !== input.depthM || this.view !== input.view ||
      this.authoritativeX !== input.authoritativeLocal?.x || this.authoritativeZ !== input.authoritativeLocal?.z || this.localId !== input.localId || this.following !== Boolean(input.following);
    this.presentation = input.presentation;
    this.layout = input.layout;
    this.configVersion = input.configVersion;
    this.widthM = input.widthM;
    this.depthM = input.depthM;
    this.view = input.view;
    this.localId = input.localId;
    this.authoritativeX = input.authoritativeLocal?.x; this.authoritativeZ = input.authoritativeLocal?.z;
    this.following = Boolean(input.following);
    return changed;
  }
  private destinationChanged(destination: Map2dPoint | null | undefined): boolean {
    const changed = this.destinationX !== destination?.x || this.destinationZ !== destination?.z;
    this.destinationX = destination?.x;
    this.destinationZ = destination?.z;
    return changed;
  }
  private domesChanged(input: readonly DomeEntry[] | undefined): boolean {
    const entries = input ?? [];
    let changed = entries.length !== this.domeEntries.length;
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index]!;
      let previous = this.domeEntries[index];
      if (!previous) {
        previous = { key: entry.key, own: entry.own, x: entry.shape.x, z: entry.shape.z, radius: entry.shape.radius };
        this.domeEntries.push(previous);
        changed = true;
        continue;
      }
      if (previous.key !== entry.key || previous.own !== entry.own || previous.x !== entry.shape.x ||
        previous.z !== entry.shape.z || previous.radius !== entry.shape.radius) changed = true;
      previous.key = entry.key;
      previous.own = entry.own;
      previous.x = entry.shape.x;
      previous.z = entry.shape.z;
      previous.radius = entry.shape.radius;
    }
    if (this.domeEntries.length > entries.length) this.domeEntries.length = entries.length;
    return changed;
  }
  private speakingChanged(input: ReadonlySet<string>): boolean {
    if (sameSpeaking(this.speaking, input)) return false;
    this.speaking.clear();
    for (const name of input) this.speaking.add(name);
    return true;
  }
  private decorationsChanged(input: readonly Map2dDecoration[], nowMs: number): boolean {
    let count = 0;
    let changed = false;
    for (const decoration of input) {
      if (decoration.expiresAtMs <= nowMs) continue;
      const previous = this.activeDecorations[count];
      if (!previous) { this.activeDecorations.push({ ...decoration }); changed = true; }
      else if (!sameDecoration(previous, decoration)) {
        previous.sessionId = decoration.sessionId;
        previous.text = decoration.text;
        previous.expiresAtMs = decoration.expiresAtMs;
        changed = true;
      }
      count += 1;
    }
    changed ||= count !== this.activeDecorations.length;
    this.activeDecorations.length = count;
    return changed;
  }
  update(input: FrameInputs, projection: Map2dProjection, staticRevision: number, portraitRevision: number): boolean {
    let changed = this.invalidated;
    this.invalidated = false;
    changed = this.sceneChanged(input) || changed;
    changed = !sameProjection(this.projection, projection) || changed;
    writeMap2dFollowProjection(this.projection, projection, false, undefined);
    changed = this.destinationChanged(input.destination) || changed;
    changed = this.domesChanged(input.proximityDomes) || changed;
    changed = this.speakingChanged(input.speaking) || changed;
    changed = this.decorationsChanged(input.decorations, input.nowMs) || changed;
    changed = this.staticRevision !== staticRevision || this.portraitRevision !== portraitRevision || changed;
    this.staticRevision = staticRevision;
    this.portraitRevision = portraitRevision;
    return changed;
  }
}
