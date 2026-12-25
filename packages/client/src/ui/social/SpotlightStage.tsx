import { useEffect, useRef, useState } from "react";
import type { RemoteTrack } from "livekit-client";
import type { SpotlightMedia, SpotlightPicture } from "./spotlightMedia";

/** Sound and pictures of the spotlight. Slides get a large view that each person can make smaller. */
export function SpotlightStage({ media, volumeFor }: { media: SpotlightMedia; volumeFor(username: string): number }) {
  const [small, setSmall] = useState(false);
  const hasScreen = media.pictures.some(picture => picture.source === "screen_share");
  return <>
    {media.sounds.map(sound => <SpotlightSound key={sound.key} track={sound.track} volume={volumeFor(sound.username)} />)}
    {media.pictures.length > 0 && <div className={`spotlight-media-grid${hasScreen && !small ? " is-large" : ""}`} role="group" aria-label="Spotlight video">
      {hasScreen && <button type="button" className="spotlight-secondary-action" aria-expanded={!small} onClick={() => setSmall(!small)}>{small ? "Larger picture" : "Smaller picture"}</button>}
      {media.pictures.map(picture => <SpotlightVideo key={picture.key} picture={picture} />)}
    </div>}
  </>;
}

function useAttached(track: RemoteTrack) {
  const holderRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = track.attach();
    holderRef.current?.append(element);
    return () => { track.detach(element); element.remove(); };
  }, [track]);
  return holderRef;
}

function SpotlightSound({ track, volume }: { track: SpotlightMedia["sounds"][number]["track"]; volume: number }) {
  const holderRef = useAttached(track);
  useEffect(() => track.setVolume(volume), [track, volume]);
  return <div ref={holderRef} hidden />;
}

function SpotlightVideo({ picture }: { picture: SpotlightPicture }) {
  const holderRef = useAttached(picture.track);
  const isScreen = picture.source === "screen_share";
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void holderRef.current?.requestFullscreen?.().catch(() => undefined);
  };
  return <figure className={isScreen ? "is-screen" : undefined}>
    <div ref={holderRef} title="Double-click for full screen" onDoubleClick={toggleFullscreen} />
    <figcaption>{picture.username} · {isScreen ? "Screen" : "Camera"}</figcaption>
  </figure>;
}
