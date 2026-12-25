import { useEffect, useMemo, useRef, useState } from "react";
import type { CameraBackgroundMode } from "../media/cameraBackground";
import type { FrameStore } from "../frame";
import type { Said } from "../frame/said";
import { useWords } from "../words/useWords";
import { deviceTrouble, voiceNews } from "./englishNews";
import { mediaControlError } from "../media/mediaControlError";
import { chosenDevice, deviceLists } from "./devices";
import { browserTrial, DeviceTrial } from "./deviceTrial";
import type { PictureShelf } from "./pictures";

interface Options { looking: boolean; camera: string; mic: string; speaker: string; background: CameraBackgroundMode; store: FrameStore; shelf: PictureShelf; tell(text: Said, more?: { problem?: boolean }): void }
const maySpeaker = () => typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

/** Which devices this computer has, and their trial while the settings are open. */
export function useDevices({ looking, camera, mic, speaker, background, store, shelf, tell }: Options) {
  const say = useWords(), [found, setFound] = useState<readonly MediaDeviceInfo[]>([]), [trying, setTrying] = useState(false), latest = useRef(tell);
  latest.current = tell;
  const look = useMemo(() => () => { void navigator.mediaDevices?.enumerateDevices().then(setFound, () => undefined); }, []);
  useEffect(() => {
    if (!looking) return;
    look();
    navigator.mediaDevices?.addEventListener("devicechange", look);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", look);
  }, [looking, look]);
  const [trial] = useState(() => new DeviceTrial(browserTrial, {
    trying: setTrying, picture: (stream) => { shelf.put({ trial: stream }); if (stream) look(); },
    level: (level) => store.change({ settings: { ...store.get().settings, level } }),
    failed: (device, cause) => { const { message } = mediaControlError(cause, device === "mic" ? "microphone" : "camera"); latest.current(deviceTrouble(message) ? voiceNews(message) : [device === "mic" ? "media.micFailed" : "media.cameraFailed"], { problem: true }); },
  }));
  const chosen = { camera, mic, background };
  useEffect(() => { void trial.again(chosen); }, [trial, camera, mic, background]);
  useEffect(() => { if (!looking) trial.stop(); }, [looking, trial]);
  useEffect(() => () => trial.stop(), [trial]);
  const lists = deviceLists(found, { camera: say("settings.camera"), mic: say("settings.mic"), speaker: say("settings.speaker") }, maySpeaker());
  return { ...lists, trying, camera: chosenDevice(lists.cameras, camera), mic: chosenDevice(lists.mics, mic), speaker: chosenDevice(lists.speakers, speaker), tryDevices: (on: boolean) => { if (on) void trial.start(chosen); else trial.stop(); } };
}
