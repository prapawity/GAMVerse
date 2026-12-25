import type { RemoteTrack, RemoteTrackPublication, Room } from "livekit-client";
import { voiceParticipantUsername } from "./mediaIdentity";
import { chooseVisibleCameras } from "./visibleCameras";

export type RemoteMediaSource = "camera" | "screen_share";
export type RemoteMediaSelection = { key: string; identity: string; username: string; name: string; source: RemoteMediaSource; track?: RemoteTrack };
export type RemoteMediaTile = RemoteMediaSelection & { track: RemoteTrack };
type RemoteMediaChoice = RemoteMediaSelection & { publication: RemoteTrackPublication; lastSpokeAtMs: number };
export type RemoteMediaSnapshot = { tiles: readonly RemoteMediaTile[]; selected: RemoteMediaSelection | null; minimized: boolean;
  /** The cameras shown side by side, or none while one picture has the stage. */
  grid: readonly RemoteMediaSelection[]; hiddenCameraCount: number };
const NOBODY: ReadonlySet<string> = new Set();
const EMPTY_SNAPSHOT: RemoteMediaSnapshot = { tiles: [], selected: null, minimized: false, grid: [], hiddenCameraCount: 0 };

function remoteMediaChoices(room: Room): RemoteMediaChoice[] {
  if (room.state !== "connected") return [];
  const tiles: RemoteMediaChoice[] = [];
  for (const participant of room.remoteParticipants.values()) {
    for (const publication of participant.videoTrackPublications.values()) {
      const { source } = publication;
      if (publication.isMuted || (source !== "camera" && source !== "screen_share")) continue;
      const username = voiceParticipantUsername(participant);
      tiles.push({ key: `${participant.identity}:${publication.trackSid}`, identity: participant.identity, username, name: participant.name?.trim() || username, source, track: publication.track, publication, lastSpokeAtMs: participant.lastSpokeAt?.getTime() ?? 0 });
    }
  }
  return tiles.sort((a, b) => Number(b.source === "screen_share") - Number(a.source === "screen_share"));
}

export function remoteMediaTiles(room: Room): RemoteMediaTile[] {
  return subscribedTiles(remoteMediaChoices(room));
}
function subscribedTiles(choices: readonly RemoteMediaChoice[]): RemoteMediaTile[] {
  return choices.flatMap(({ publication, lastSpokeAtMs: _spoke, track, ...tile }) =>
    track && track.kind === "video" && publication.isSubscribed ? [{ ...tile, track }] : []);
}

/** A shared screen that returns within this time is as large as it was, for this viewer. */
export const SCREEN_SIZE_KEPT_MS = 120_000;

/** Selects video publications and keeps only what can be seen subscribed: the opened picture and the visible cameras. */
export class RemoteMediaViewerState {
  snapshot: RemoteMediaSnapshot = EMPTY_SNAPSHOT;
  availableTiles: readonly RemoteMediaSelection[] = [];
  /** Who is in the voice room with me now and so really receives what I send, by media identity. */
  present: ReadonlySet<string> = NOBODY;
  private room: Room | null = null;
  private visibleCameras: string[] = [];
  /** The camera the person chose to see alone. */
  private openedCamera: string | null = null;
  /** How somebody's screen was watched when it was seen last. An interruption makes it a new track in a new room. */
  private readonly watched = new Map<string, { minimized: boolean; atMs: number }>();
  /** The person whose camera is looked at large, beside whatever else is shown. */
  private pinned: string | null = null;
  constructor(private readonly nowMs: () => number = Date.now) {}

  setRoom(room: Room | null): void {
    this.rememberSize();
    this.room = room;
    this.present = NOBODY;
    this.availableTiles = [];
    this.visibleCameras = [];
    this.openedCamera = null;
    this.snapshot = EMPTY_SNAPSHOT;
  }
  refresh(room: Room): boolean {
    if (room !== this.room) return false;
    this.rememberSize();
    const present = [...room.remoteParticipants.values()].map(participant => participant.identity);
    if (present.length !== this.present.size || present.some(identity => !this.present.has(identity))) this.present = new Set(present);
    const choices = remoteMediaChoices(room);
    this.availableTiles = choices.map(({ publication: _publication, lastSpokeAtMs: _spoke, ...tile }) => tile);
    const previous = this.snapshot.selected;
    const previousSelected = previous && this.availableTiles.find(tile => tile.key === previous.key);
    const screenShare = this.availableTiles.find(tile => tile.source === "screen_share");
    const selected = screenShare && previousSelected?.source !== "screen_share" ? screenShare : previousSelected ?? this.availableTiles[0] ?? null;
    const newScreen = selected?.source === "screen_share" && previousSelected?.source !== "screen_share";
    const minimized = newScreen ? this.sizeBefore(selected.username) : this.availableTiles.length > 0 && this.snapshot.minimized;
    this.show(choices, selected, minimized);
    return true;
  }
  private rememberSize(): void {
    const { selected, minimized } = this.snapshot;
    if (selected?.source === "screen_share") this.watched.set(selected.username, { minimized, atMs: this.nowMs() });
  }
  /** Small, unless this very screen was watched large a moment ago. */
  private sizeBefore(username: string): boolean {
    const before = this.watched.get(username);
    return !before || this.nowMs() - before.atMs > SCREEN_SIZE_KEPT_MS || before.minimized;
  }
  open(key: string): void {
    const selected = this.availableTiles.find(tile => tile.key === key);
    if (!selected) return;
    this.openedCamera = selected.source === "camera" ? key : null;
    if (this.room) this.show(remoteMediaChoices(this.room), selected, this.snapshot.minimized);
  }
  /** This camera keeps its place although others speak. It does not take the place of a shared screen. False: nothing is new. */
  pin(username: string | null): boolean {
    if (this.pinned === username) return false;
    this.pinned = username;
    return this.room !== null && this.refresh(this.room);
  }
  /** Back from one opened camera to all of them. */
  showAll(): void {
    this.openedCamera = null;
    if (this.room) this.refresh(this.room);
  }
  toggleSize(): void {
    if (!this.snapshot.selected) return;
    this.snapshot = { ...this.snapshot, minimized: !this.snapshot.minimized };
  }

  private show(choices: readonly RemoteMediaChoice[], selected: RemoteMediaSelection | null, minimized: boolean): void {
    const cameras = choices.filter(tile => tile.source === "camera");
    if (!cameras.some(tile => tile.key === this.openedCamera)) this.openedCamera = null;
    this.visibleCameras = chooseVisibleCameras(cameras, this.visibleCameras, cameras.find(tile => tile.username === this.pinned)?.key ?? (selected?.source === "camera" ? selected.key : null));
    this.syncSubscriptions(choices, selected);
    const showGrid = selected?.source === "camera" && !this.openedCamera && this.visibleCameras.length > 1;
    this.snapshot = { tiles: subscribedTiles(choices), selected, minimized,
      grid: showGrid ? this.visibleCameras.flatMap(key => this.availableTiles.find(tile => tile.key === key) ?? []) : [],
      hiddenCameraCount: cameras.length - this.visibleCameras.length };
  }

  private syncSubscriptions(choices: readonly RemoteMediaChoice[], selected: RemoteMediaSelection | null): void {
    const keep = new Set<string>(this.visibleCameras);
    if (selected) {
      keep.add(selected.key);
      if (selected.source === "screen_share") {
        const camera = choices.find(tile => tile.source === "camera" && tile.identity === selected.identity);
        if (camera) keep.add(camera.key);
      }
    }
    for (const participant of this.room?.remoteParticipants.values() ?? []) {
      for (const publication of participant.videoTrackPublications.values()) {
        const shouldSubscribe = keep.has(`${participant.identity}:${publication.trackSid}`) && !publication.isMuted;
        if (publication.isDesired !== shouldSubscribe) publication.setSubscribed(shouldSubscribe);
      }
    }
  }
}

export function screenCameraTile(tiles: readonly RemoteMediaTile[], selected: RemoteMediaSelection | null): RemoteMediaTile | undefined {
  if (selected?.source !== "screen_share") return undefined;
  return tiles.find(tile => tile.source === "camera" && tile.identity === selected.identity);
}
