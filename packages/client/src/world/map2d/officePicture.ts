import type { RoomLayout } from "@gammyverse/shared";

/** Dimensions in metres include the painted border. Both SVGs use the world origin at the centre. */
export type OfficePicture = { url: string; widthM: number; depthM: number };
export type PictureJob = { pause(paused: boolean): void; cancel(): void };
export type PaintOffice = (layout: RoomLayout, done: (picture: OfficePicture | null) => void) => PictureJob;

function hasArtwork(layout: RoomLayout | null): layout is RoomLayout {
  return !!layout && !!(layout.ground || layout.roadways?.length || layout.walls.length || layout.props.length);
}

/** One per open office. A RoomLayout's version field is its format, not its edit number.
 * The office publishes immutable layout snapshots, independently of players and translated labels. */
export class OfficePictures {
  private readonly listeners = new Set<() => void>();
  private layout: RoomLayout | null = null;
  private picture: OfficePicture | null = null;
  private job?: PictureJob;
  private hidden = false;
  private needed = false;
  private generation = 0;

  constructor(private readonly paint: PaintOffice, private readonly release = URL.revokeObjectURL.bind(URL)) {}

  read = () => this.picture;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    this.update();
    return () => { this.listeners.delete(listener); this.update(); };
  };

  show(layout: RoomLayout | null): void {
    if (this.layout === layout) return;
    this.generation += 1;
    this.job?.cancel();
    this.job = undefined;
    this.layout = layout;
    this.needed = hasArtwork(layout);
    if (!this.needed) this.replace(null);
    this.update();
  }

  setHidden(hidden: boolean): void { this.hidden = hidden; this.update(); }

  private update(): void {
    const paused = this.hidden || !this.listeners.size;
    this.job?.pause(paused);
    const layout = this.layout;
    if (paused || !this.needed || !layout) return;
    this.needed = false;
    const generation = this.generation;
    this.job = this.paint(layout, (picture) => {
      if (this.generation !== generation) {
        if (picture) this.release(picture.url);
        return;
      }
      this.job = undefined;
      this.replace(picture);
    });
  }

  private replace(picture: OfficePicture | null): void {
    const old = this.picture;
    this.picture = picture;
    if (old !== picture) for (const listener of this.listeners) listener();
    if (old) this.release(old.url);
  }

  dispose(): void { this.listeners.clear(); this.show(null); }
}
