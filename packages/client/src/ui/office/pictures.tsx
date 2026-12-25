import { useEffect, useRef, useSyncExternalStore } from "react";

interface Track { attach(element: HTMLMediaElement): unknown; detach(element: HTMLMediaElement): unknown }
export interface RunningPictures { readonly cameras: Readonly<Record<string, Track>>; readonly shared: Track | null; readonly myScreen: Track | null; readonly trial: MediaStream | null }

/** The pictures that run now. Each place on the screen asks for its own one, so a new track draws one tile and not the office. */
export class PictureShelf {
  private now: RunningPictures = { cameras: {}, shared: null, myScreen: null, trial: null };
  private readonly listeners = new Set<() => void>();
  readonly get = (): RunningPictures => this.now;
  readonly subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  put(part: Partial<RunningPictures>): void { this.now = { ...this.now, ...part }; for (const listener of [...this.listeners]) listener(); }
}
const usePicture = <T,>(shelf: PictureShelf, part: (now: RunningPictures) => T): T => { const read = () => part(shelf.get()); return useSyncExternalStore(shelf.subscribe, read, read); };

// A live picture has nothing to pause: a local pause would only freeze it.
const keepPlaying = (event: React.SyntheticEvent<HTMLVideoElement>) => { if (!event.currentTarget.ended) void event.currentTarget.play().catch(() => undefined); };

function Picture({ track, mirrored }: { track: Track | null; mirrored?: boolean }) {
  const place = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = place.current;
    if (!track || !video) return;
    track.attach(video);
    return () => { track.detach(video); video.srcObject = null; };
  }, [track]);
  return track ? <video ref={place} className={mirrored ? "is-mirrored" : undefined} autoPlay muted playsInline onPause={keepPlaying} /> : null;
}
export const CameraPicture = ({ shelf, person, mirrored }: { shelf: PictureShelf; person: string; mirrored?: boolean }) => <Picture mirrored={mirrored} track={usePicture(shelf, (now) => now.cameras[person] ?? null)} />;
export const SharedPicture = ({ shelf }: { shelf: PictureShelf }) => <Picture track={usePicture(shelf, (now) => now.shared)} />;
export const MyScreenPicture = ({ shelf }: { shelf: PictureShelf }) => <Picture track={usePicture(shelf, (now) => now.myScreen)} />;

/** My camera in the settings. It runs on this computer only and is sent to nobody. */
export function TrialPicture({ shelf }: { shelf: PictureShelf }) {
  const stream = usePicture(shelf, (now) => now.trial), place = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (place.current) place.current.srcObject = stream; }, [stream]);
  return stream ? <video ref={place} className="is-mirrored" autoPlay muted playsInline /> : null;
}
