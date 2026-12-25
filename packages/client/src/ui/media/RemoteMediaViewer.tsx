import { useEffect, useRef, type CSSProperties, type SyntheticEvent } from "react";
import { screenCameraTile, type RemoteMediaSelection, type RemoteMediaSnapshot } from "./remoteMediaState";
import { gridColumns } from "./visibleCameras";
import "./RemoteMediaViewer.css";

function ViewerSizeGlyph({ expanded }: { expanded: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{expanded ? <path d="M7 3H3v4m10-4h4v4M3 13v4h4m10-4v4h-4M3 7l5-5m9 5-5-5M3 13l5 5m9-5-5 5"/> : <path d="M3 7V3h4m6 0h4v4M7 17H3v-4m14 0v4h-4"/>}</svg>;
}

function GridGlyph() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M3 3h6v6H3zm8 0h6v6h-6zM3 11h6v6H3zm8 0h6v6h-6z"/></svg>;
}

function ScreenShareArrow({ direction }: { direction: "previous" | "next" }) {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={direction === "previous" ? "m12 4-6 6 6 6" : "m8 4 6 6-6 6"} /></svg>;
}

// A live stream has nothing to pause: a local pause only freezes the picture while the sender keeps going.
const keepPlaying = (event: SyntheticEvent<HTMLVideoElement>) => { if (!event.currentTarget.ended) void event.currentTarget.play().catch(() => undefined); };

function RemoteVideo({ track, label, className, title, onDoubleClick }: { track: RemoteMediaSelection["track"]; label: string; className?: string; title?: string; onDoubleClick?(): void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!track || !video) return;
    track.attach(video);
    return () => { track.detach(video); video.srcObject = null; };
  }, [track]);
  if (!track) return <div className="remote-media-loading" role="status">Connecting video…</div>;
  return <video ref={videoRef} className={className} autoPlay muted playsInline onPause={keepPlaying} onDoubleClick={onDoubleClick} title={title} aria-label={label} />;
}

type Props = Omit<RemoteMediaSnapshot, "grid" | "hiddenCameraCount"> & Partial<Pick<RemoteMediaSnapshot, "grid" | "hiddenCameraCount">> & {
  availableTiles?: readonly RemoteMediaSelection[]; speakingUsernames?: ReadonlySet<string>;
  onToggleSize(): void; onSelect(key: string): void; onShowAll?(): void;
};
export function RemoteMediaViewer({ tiles, availableTiles = tiles, selected, minimized, grid = [], hiddenCameraCount = 0, speakingUsernames, onToggleSize, onSelect, onShowAll }: Props) {
  const camera = screenCameraTile(tiles, selected);
  const screenShares = availableTiles.filter(tile => tile.source === "screen_share");
  const screenIndex = screenShares.findIndex(tile => tile.key === selected?.key);
  const cameraCount = availableTiles.filter(tile => tile.source === "camera").length;
  const stageRef = useRef<HTMLDivElement>(null);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void stageRef.current?.requestFullscreen?.().catch(() => undefined);
  };
  if (!selected) return null;
  const showsGrid = grid.length > 1;
  return <aside className={`remote-media-viewer${minimized ? " is-minimized" : ""}`} aria-label="Camera and screen viewer" onPointerDown={event => event.stopPropagation()}>
    <header>
      <strong>{showsGrid ? `${cameraCount} cameras${hiddenCameraCount ? ` · ${hiddenCameraCount} not shown` : ""}` : `${selected.name} · ${selected.source === "screen_share" ? "Screen" : "Camera"}`}</strong>
      <span className="remote-media-actions">
        {!showsGrid && selected.source === "camera" && cameraCount > 1 && onShowAll && <button type="button" title="Show all cameras" aria-label="Show all cameras" onClick={onShowAll}><GridGlyph /></button>}
        <button type="button" title={minimized ? "Expand" : "Minimize"} aria-label={minimized ? "Expand media viewer" : "Minimize media viewer"} aria-expanded={!minimized} onClick={onToggleSize}><ViewerSizeGlyph expanded={minimized} /></button>
      </span>
    </header>
    <div ref={stageRef} className="remote-media-stage">
      {showsGrid
        ? <ul className="remote-media-grid" style={{ "--remote-media-columns": gridColumns(grid.length) } as CSSProperties}>{grid.map(tile =>
          <li key={tile.key} className={speakingUsernames?.has(tile.username) ? "is-speaking" : undefined}>
            <RemoteVideo track={tile.track} label={`${tile.name}'s camera`} />
            <button type="button" title={`Show only ${tile.name}`} aria-label={`Show only ${tile.name}`} onClick={() => onSelect(tile.key)}><span>{tile.name}</span></button>
          </li>)}</ul>
        : <RemoteVideo key={selected.key} track={selected.track} title="Double-click for full screen" onDoubleClick={toggleFullscreen} label={`${selected.name}'s ${selected.source === "screen_share" ? "screen share" : "camera"}`} />}
      {screenIndex >= 0 && screenShares.length > 1 && <>
        <button type="button" className="remote-media-switcher previous" aria-label="Previous screen share" onClick={() => onSelect(screenShares[(screenIndex - 1 + screenShares.length) % screenShares.length]!.key)}><ScreenShareArrow direction="previous" /></button>
        <span className="remote-media-position" aria-live="polite">{screenIndex + 1} / {screenShares.length}</span>
        <button type="button" className="remote-media-switcher next" aria-label="Next screen share" onClick={() => onSelect(screenShares[(screenIndex + 1) % screenShares.length]!.key)}><ScreenShareArrow direction="next" /></button>
      </>}
      {camera && <RemoteVideo track={camera.track} className="remote-media-pip" label={`${camera.name}'s camera picture in picture`} />}
    </div>
  </aside>;
}
