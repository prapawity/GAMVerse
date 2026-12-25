import { useEffect, useMemo, useRef, useState } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { DeviceSelect, LevelMeter } from "../frame/DeviceParts";
import { Button, CameraTile, Choice, Switch } from "../kit";
import type { CameraBackgroundMode } from "../media/cameraBackground";
import { mediaControlError } from "../media/mediaControlError";
import { chosenDevice, deviceLists } from "../office/devices";
import { browserTrial, DeviceTrial } from "../office/deviceTrial";
import { deviceTrouble, voiceNews } from "../office/englishNews";
import { playTrialSound } from "../office/trialSound";
import { speak, type Said } from "../frame/said";
import { useWords } from "../words/useWords";

export interface DeviceCheckProps {
  camera: string; mic: string; speaker: string; background: CameraBackgroundMode; lessNoise: boolean;
  /** Our own filter does not run on this computer. */
  noiseFallback: boolean;
  onDevice(kind: "mic" | "camera" | "speaker", id: string): Promise<void>; onBackground(mode: CameraBackgroundMode): Promise<void>; onLessNoise(on: boolean): void;
}
const maySpeaker = () => typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

/** Mic, camera and speaker of this computer. The trial starts with a press, so that no camera light surprises anybody, and nothing is sent. */
export function DeviceCheck({ camera, mic, speaker, background, lessNoise, noiseFallback, onDevice, onBackground, onLessNoise }: DeviceCheckProps) {
  const say = useWords(), [found, setFound] = useState<readonly MediaDeviceInfo[]>([]), [trying, setTrying] = useState(false), [picture, setPicture] = useState<MediaStream | null>(null), [level, setLevel] = useState(0), [note, setNote] = useState<{ said: Said; problem: boolean } | null>(null), video = useRef<HTMLVideoElement>(null);
  const look = useMemo(() => () => { void navigator.mediaDevices?.enumerateDevices().then(setFound, () => undefined); }, []);
  const [trial] = useState(() => new DeviceTrial(browserTrial, {
    trying: setTrying, picture: (stream) => { setPicture(stream); if (stream) look(); }, level: setLevel,
    failed: (device, cause) => { const { message } = mediaControlError(cause, device === "mic" ? "microphone" : "camera"); setNote({ said: deviceTrouble(message) ? voiceNews(message) : [device === "mic" ? "media.micFailed" : "media.cameraFailed"], problem: true }); },
  }));
  const chosen = { camera, mic, background };
  useEffect(() => {
    look();
    navigator.mediaDevices?.addEventListener("devicechange", look);
    return () => { navigator.mediaDevices?.removeEventListener("devicechange", look); trial.stop(); };
  }, [look, trial]);
  useEffect(() => { void trial.again(chosen); }, [trial, camera, mic, background]);
  useEffect(() => { if (video.current) video.current.srcObject = picture; }, [picture]);
  const lists = deviceLists(found, { camera: say("settings.camera"), mic: say("settings.mic"), speaker: say("settings.speaker") }, maySpeaker());
  const tried = (work: Promise<void>, said: Said) => { setNote(null); void work.catch(() => setNote({ said, problem: true })); };
  const play = () => { setNote({ said: ["wayIn.soundPlayed"], problem: false }); void playTrialSound(speaker).catch(() => setNote({ said: ["wayIn.soundFailed"], problem: true })); };
  return <><div className="e-check is-pair">
    <div><CameraTile name={say("tile.onlyYou")} voice="micOff">{picture ? <video ref={video} className="is-mirrored" autoPlay muted playsInline /> : undefined}</CameraTile>
      <Button wide icon="camera" off={trying} word={say(trying ? "settings.stopTrying" : "settings.tryDevices")} onPress={() => { setNote(null); if (trying) trial.stop(); else void trial.start(chosen); }} />
      {trying && <LevelMeter level={level} />}</div>
    <div>
      <DeviceSelect icon="mic" name={say("settings.mic")} choices={lists.mics} chosen={chosenDevice(lists.mics, mic)} onChoose={(id) => tried(onDevice("mic", id), ["media.deviceFailed"])} />
      <DeviceSelect icon="camera" name={say("settings.camera")} choices={lists.cameras} chosen={chosenDevice(lists.cameras, camera)} onChoose={(id) => tried(onDevice("camera", id), ["media.deviceFailed"])} />
      {lists.speakers.length > 0 && <DeviceSelect icon="sound" name={say("settings.speaker")} choices={lists.speakers} chosen={chosenDevice(lists.speakers, speaker)} onChoose={(id) => tried(onDevice("speaker", id), ["media.deviceFailed"])} />}
      <Button wide icon="play" word={say("settings.playSound")} onPress={play} />
    </div></div>
    {note && (note.problem ? <EntryProblem text={speak(say, note.said)} /> : <p role="status">{speak(say, note.said)}</p>)}
    <Choice<CameraBackgroundMode> look="short" nameShown name={say("settings.behindMe")} value={background} onChoose={(mode) => tried(onBackground(mode), ["media.behindFailed"])}
      answers={[{ value: "off", word: say("settings.behindReal") }, { value: "blur", word: say("settings.behindBlurred") }, { value: "image", word: say("settings.behindPicture") }]} />
    <Switch word={say("settings.lessNoise")} help={say(noiseFallback ? "set.noiseFallback" : "settings.lessNoiseHelp")} on={lessNoise} onChange={onLessNoise} />
  </>;
}
