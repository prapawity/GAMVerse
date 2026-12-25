import { useEffect, useRef, useState, type RefObject } from "react";
import { RemoteAudioOutput } from "./remoteAudioOutput";
import { proximityFade, remoteSoundVolume } from "./remoteAudioVolume";

export type RemoteAudioSettings = {
  /** Volume the listener chose for a person. */
  level(username: string): number;
  /** Null when the person is not in sight. */
  distance(username: string): number | null;
  spotlightOff: boolean;
};

/** The one place in the office where other people are heard. */
export function useRemoteAudio(place: RefObject<HTMLElement | null>, settings: RemoteAudioSettings, speakerId: string) {
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [output] = useState(() => new RemoteAudioOutput({
    createContext: () => typeof AudioContext === "undefined" ? null : new AudioContext(),
    createSpeaker: () => new Audio(),
    place: element => { place.current?.append(element); },
  }, (sound, all) => {
    const { level, distance, spotlightOff } = settingsRef.current;
    const metres = sound.kind === "proximity" ? distance(sound.username) : 0;
    return remoteSoundVolume(sound, all, { level: level(sound.username), fade: metres === null ? 0 : proximityFade(metres) }, spotlightOff);
  }));
  output.prefer(speakerId);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => output.subscribe(() => setBlocked(output.blocked)), [output]);
  useEffect(() => { output.refreshVolumes(); }, [output, settings.spotlightOff]);
  return { output, blocked };
}
