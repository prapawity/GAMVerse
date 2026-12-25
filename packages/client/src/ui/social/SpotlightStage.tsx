import { useEffect, useRef, useState } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import type { RemoteAudioOutput } from "../media/remoteAudioOutput";
import type { SpotlightMedia, SpotlightPicture } from "./spotlightMedia";

/** Sound and pictures of the spotlight. Slides get a large view that each person can make smaller. */
export function SpotlightStage({ media, output }: { media: SpotlightMedia; output: RemoteAudioOutput }) {
  const say = useWords(), [small, setSmall] = useState(false);
  const hasScreen = media.pictures.some(picture => picture.source === "screen_share");
  return <>
    {media.sounds.map(sound => <SpotlightSound key={sound.key} sound={sound} output={output} />)}
    {media.pictures.length > 0 && <div className={`spotlight-media-grid${hasScreen && !small ? " is-large" : ""}`} role="group" aria-label={say("air.pictures")}>
      {hasScreen && <Button icon={small ? "closer" : "further"} word={say(small ? "air.larger" : "air.smaller")} words={[say("air.larger"), say("air.smaller")]} opens={!small} onPress={() => setSmall(!small)} />}
      {media.pictures.map(picture => <SpotlightVideo key={picture.key} picture={picture} />)}
    </div>}
  </>;
}

function SpotlightSound({ sound: { track, username, source }, output }: { sound: SpotlightMedia["sounds"][number]; output: RemoteAudioOutput }) {
  useEffect(() => {
    output.attach(track, { username, kind: "spotlight", source });
    return () => output.detach(track);
  }, [track, username, source, output]);
  return null;
}

function SpotlightVideo({ picture }: { picture: SpotlightPicture }) {
  const say = useWords(), holderRef = useRef<HTMLDivElement>(null);
  const { track } = picture;
  useEffect(() => {
    const element = track.attach();
    holderRef.current?.append(element);
    return () => { track.detach(element); element.remove(); };
  }, [track]);
  const isScreen = picture.source === "screen_share";
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void holderRef.current?.requestFullscreen?.().catch(() => undefined);
  };
  return <figure className={isScreen ? "is-screen" : undefined}>
    <div ref={holderRef} title={say("air.fullScreen")} onDoubleClick={toggleFullscreen} />
    <figcaption>{picture.username} · {say(isScreen ? "air.screen" : "air.camera")}</figcaption>
  </figure>;
}
