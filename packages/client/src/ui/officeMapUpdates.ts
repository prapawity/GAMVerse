import { applyMapPropsPatch, isMapRevision, projectDeskOwners, readRoomLayout, type OfficeDesk, type RoomLayout, type RoomLayoutProp, type ServerMapState } from "@gammyverse/shared";
import { joinMaps, joinProps } from "./editing/mapMerge";

/** Bursts of `office-map` messages inside this window are applied as one scene rebuild. */
export const OFFICE_MAP_APPLY_WINDOW_MS = 300;

const signatureByLayout = new WeakMap<RoomLayout, string>();

function layoutSignature(layout: RoomLayout) {
  let signature = signatureByLayout.get(layout);
  if (signature === undefined) {
    signature = JSON.stringify(layout);
    signatureByLayout.set(layout, signature);
  }
  return signature;
}

/**
 * True when two parsed layouts render identically. The world canvas rebuilds its
 * whole scene whenever the layout object changes, so an update that carries
 * nothing new must keep the previous object.
 */
export function sameRoomLayout(first: RoomLayout | null, second: RoomLayout | null) {
  if (first === second) return true;
  if (!first || !second) return false;
  return layoutSignature(first) === layoutSignature(second);
}

type Timers = { set(callback: () => void, delayMs: number): unknown; clear(handle: unknown): void };
const BROWSER_TIMERS: Timers = { set: (callback, delayMs) => setTimeout(callback, delayMs), clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>) };

/**
 * First value applies immediately so a single edit shows up with no added delay.
 * Values pushed while the window is open are collapsed to the latest one, applied
 * when the window closes, so a burst of N updates costs at most one apply per window.
 */
export function createLeadingTrailingScheduler<Value>(apply: (value: Value) => void, windowMs: number, timers: Timers = BROWSER_TIMERS) {
  let handle: unknown;
  let open = false;
  let pending: { value: Value } | undefined;

  const openWindow = () => {
    open = true;
    handle = timers.set(() => {
      open = false;
      handle = undefined;
      if (!pending) return;
      const { value } = pending;
      pending = undefined;
      apply(value);
      openWindow();
    }, windowMs);
  };

  return {
    push(value: Value) {
      if (open) { pending = { value }; return; }
      apply(value);
      openWindow();
    },
    /** Drop anything not yet applied, for example when the connection ends. */
    cancel() {
      if (handle !== undefined) timers.clear(handle);
      handle = undefined;
      open = false;
      pending = undefined;
    },
  };
}

export type PropsPatchOutcome =
  | { kind: "apply"; next: ServerMapState & { revision: number } }
  | { kind: "stale" }
  | { kind: "resync" };

/**
 * Decide what to do with a props-changed message. Patches are ordered by the room's
 * revision, never by configVersion: a props-only save leaves the map's configVersion
 * unchanged, so comparing it would silently drop every saved prop until a refresh.
 */
export function resolvePropsPatch(known: ServerMapState | null, payload: unknown): PropsPatchOutcome {
  const revision = typeof payload === "object" && payload !== null && "revision" in payload ? payload.revision : undefined;
  if (typeof revision !== "number" || !Number.isInteger(revision)) return { kind: "resync" };
  if (known?.revision !== undefined && revision <= known.revision) return { kind: "stale" };
  const next = applyMapPropsPatch(known, payload);
  return next ? { kind: "apply", next } : { kind: "resync" };
}

/** After a reconnect the room says which map it has. True when this client missed a change and has to ask for the map. */
export function missedMapChange(known: ServerMapState | null, payload: unknown): boolean {
  return known !== null && isMapRevision(payload) && payload.revision !== known.revision;
}

/** The room's whole map, or null when the message is not one. A server of before the desks had a version of their own counts both in configVersion. */
export function readOfficeMapMessage(payload: unknown): (ServerMapState & { desksVersion: number }) | null {
  if (typeof payload !== "object" || payload === null || !("config" in payload) || !("configVersion" in payload) || !Number.isInteger(payload.configVersion)) return null;
  const configVersion = payload.configVersion as number;
  const desksVersion = "desksVersion" in payload && Number.isInteger(payload.desksVersion) ? payload.desksVersion as number : configVersion;
  return { config: payload.config, configVersion, desksVersion, revision: "revision" in payload && typeof payload.revision === "number" ? payload.revision : undefined };
}

/** A map draft with the desk owners of the newest map. Owners are nobody's edit: they change while somebody builds, and the server puts them back on every save. */
export function takeDeskOwners(draft: RoomLayout, newest: RoomLayout): RoomLayout {
  const owners = new Map(newest.zones.map((zone) => [zone.id, zone.ownerUsername]));
  if (draft.zones.every((zone) => !owners.has(zone.id) || owners.get(zone.id) === zone.ownerUsername)) return draft;
  return { ...draft, zones: draft.zones.map((zone) => {
    if (!owners.has(zone.id) || owners.get(zone.id) === zone.ownerUsername) return zone;
    const { ownerUsername: _before, ...free } = zone;
    void _before;
    const owner = owners.get(zone.id);
    return owner ? { ...free, ownerUsername: owner } : free;
  }) };
}

/**
 * The layout on screen with the desk owners a claim or release answered with.
 * A layout that already has these owners is returned as it is, so the scene is
 * not rebuilt again when the map message about the same change came first.
 */
export function applyDeskOwners(current: RoomLayout | null, desks: readonly OfficeDesk[]): RoomLayout | null {
  if (!current) return null;
  const owned = projectDeskOwners(current, desks);
  if (owned.zones.every((zone, index) => zone.ownerUsername === current.zones[index]!.ownerUsername)) return current;
  // Parsed like every server map, so that map message compares equal (sameRoomLayout) when it comes second.
  return readRoomLayout({ layout: owned });
}

/**
 * The map on screen after my own save. What colleagues did while my editor was open is there already, because the room is
 * told before the save is answered; so only my own changes are put on it, where nobody changed the same place later.
 */
export const afterMapSave = (shown: RoomLayout | null, base: RoomLayout, saved: RoomLayout): RoomLayout => (shown ? joinMaps(base, saved, shown).layout : saved);
export function afterFurnitureSave(shown: RoomLayout | null, base: readonly RoomLayoutProp[], saved: readonly RoomLayoutProp[]): RoomLayout | null {
  if (!shown) return null;
  const { props } = joinProps(base, saved, shown.props);
  return props === shown.props ? shown : { ...shown, props };
}
