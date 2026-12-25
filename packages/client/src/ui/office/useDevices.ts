import { useEffect, useMemo, useRef, useState } from "react";
import type { CameraBackgroundMode } from "../media/cameraBackground";
import type { FrameStore } from "../frame";
import type { DeviceSettings } from "../frame/frameState";
import type { MicrophoneInUse } from "../media/microphoneCare";
import { emptyListWord } from "../settings/deviceState";
import { NOT_TRIED, trialListener, trialRuns } from "../settings/trialState";
import { useWords } from "../words/useWords";
import { chosenDevice, deviceLists } from "./devices";
import { browserTrial, DeviceTrial } from "./deviceTrial";
import type { PictureShelf } from "./pictures";
import { besideTalk } from "./talkMicTrial";

interface Options { looking: boolean; camera: string; mic: string; speaker: string; background: CameraBackgroundMode; store: FrameStore; shelf: PictureShelf; /** My mic is on in a talk. */ micOn: boolean; micInUse(): MicrophoneInUse | null }
/** What the settings show about the devices, apart from what the person has set. */
type FoundDevices = Pick<DeviceSettings, "cameras" | "mics" | "speakers" | "camera" | "mic" | "speaker" | "trying" | "trial" | "noCamera" | "noMic">;
const maySpeaker = () => typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

/** Which devices this computer has, and their trial while the settings are open. */
export function useDevices({ looking, camera, mic, speaker, background, store, shelf, micOn, micInUse }: Options): { shown: FoundDevices; tryDevices(on: boolean): void } {
  const say = useWords(), [found, setFound] = useState<readonly MediaDeviceInfo[]>([]), [tried, setTried] = useState(NOT_TRIED), inUse = useRef(micInUse);
  inUse.current = micInUse;
  const look = useMemo(() => () => { void navigator.mediaDevices?.enumerateDevices().then(setFound, () => undefined); }, []);
  useEffect(() => {
    if (!looking) return;
    look();
    navigator.mediaDevices?.addEventListener("devicechange", look);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", look);
  }, [looking, look]);
  const [trial] = useState(() => new DeviceTrial(besideTalk(browserTrial, () => inUse.current()), trialListener({
    change: setTried, opened: look, picture: (stream) => shelf.put({ trial: stream }),
    level: (level) => store.change({ settings: { ...store.get().settings, level } }),
  })));
  const chosen = { camera, mic, background };
  useEffect(() => { void trial.again(chosen); }, [trial, camera, mic, background, micOn]);
  useEffect(() => { if (!looking) trial.stop(); }, [looking, trial]);
  useEffect(() => () => trial.stop(), [trial]);
  const lists = deviceLists(found, { camera: say("settings.camera"), mic: say("settings.mic"), speaker: say("settings.speaker") }, maySpeaker());
  return {
    shown: {
      ...lists, camera: chosenDevice(lists.cameras, camera), mic: chosenDevice(lists.mics, mic), speaker: chosenDevice(lists.speakers, speaker),
      trying: trialRuns(tried), trial: { micOpen: tried.micOpen, faults: tried.faults, tries: tried.tries },
      noCamera: emptyListWord("videoinput", tried.faults.camera, found), noMic: emptyListWord("audioinput", tried.faults.mic, found),
    },
    tryDevices: (on) => { if (on) void trial.start(chosen); else trial.stop(); },
  };
}
