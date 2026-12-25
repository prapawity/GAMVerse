import { useEffect, useMemo, useRef, useState } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { DeviceSelect, LevelMeter } from "../frame/DeviceParts";
import { Button, CameraTile, Choice, Switch } from "../kit";
import type { CameraBackgroundMode } from "../media/cameraBackground";
import { ConnectionTest, type ConnectionTestProps } from "../media/ConnectionTest";
import { chosenDevice, deviceLists } from "../office/devices";
import { browserTrial, DeviceTrial } from "../office/deviceTrial";
import { playTrialSound } from "../office/trialSound";
import { speak, type Said } from "../frame/said";
import { useWords } from "../words/useWords";
import { DeviceProblems } from "./DeviceProblems";
import { deviceFault, deviceNews, emptyListWord, NO_FAULTS, soundWord, type DeviceFaults } from "./deviceState";

export interface DeviceCheckProps {
  camera: string; mic: string; speaker: string; background: CameraBackgroundMode; lessNoise: boolean;
  /** Our own filter does not run on this computer. */
  noiseFallback: boolean;
  /** The office whose line can be tried; without one there is no test. */
  line?: ConnectionTestProps;
  onDevice(kind: "mic" | "camera" | "speaker", id: string): Promise<void>; onBackground(mode: CameraBackgroundMode): Promise<void>; onLessNoise(on: boolean): void;
}
const maySpeaker = () => typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

/** Mic, camera and speaker of this computer. The trial starts with a press, so that no camera light surprises anybody, and nothing is sent. */
export function DeviceCheck({ camera, mic, speaker, background, lessNoise, noiseFallback, line, onDevice, onBackground, onLessNoise }: DeviceCheckProps) {
  const say = useWords(), [found, setFound] = useState<readonly MediaDeviceInfo[]>([]), [trying, setTrying] = useState(false), [picture, setPicture] = useState<MediaStream | null>(null), [level, setLevel] = useState(0), [micOpen, setMicOpen] = useState(false), [faults, setFaults] = useState<DeviceFaults>(NO_FAULTS), [tries, setTries] = useState(0), [note, setNote] = useState<{ said: Said; problem: boolean } | null>(null), video = useRef<HTMLVideoElement>(null);
  const look = useMemo(() => () => { void navigator.mediaDevices?.enumerateDevices().then(setFound, () => undefined); }, []);
  const [trial] = useState(() => new DeviceTrial(browserTrial, {
    // A fault stays until its own device works or the trial ends, so nothing jumps while somebody checks again.
    trying: (on) => { setTrying(on); if (on) setTries((count) => count + 1); else setFaults(NO_FAULTS); }, level: setLevel,
    picture: (stream) => { setPicture(stream); if (stream) { setFaults((now) => ({ ...now, camera: null })); look(); } },
    micOpen: (on) => { setMicOpen(on); if (on) { setFaults((now) => ({ ...now, mic: null })); look(); } },
    failed: (device, cause) => setFaults((now) => ({ ...now, [device]: deviceFault(device, cause) })),
  }));
  const chosen = { camera, mic, background };
  useEffect(() => {
    look();
    navigator.mediaDevices?.addEventListener("devicechange", look);
    return () => { navigator.mediaDevices?.removeEventListener("devicechange", look); trial.stop(); };
  }, [look, trial]);
  useEffect(() => { void trial.again(chosen); }, [trial, camera, mic, background]);
  useEffect(() => { if (video.current) video.current.srcObject = picture; }, [picture]);
  const lists = deviceLists(found, { camera: say("settings.camera"), mic: say("settings.mic"), speaker: say("settings.speaker") }, maySpeaker()), running = trying && !(faults.mic && faults.camera);
  const start = () => { setNote(null); void trial.start(chosen); };
  const tried = (work: Promise<void>, said: Said) => { setNote(null); void work.catch(() => setNote({ said, problem: true })); };
  const play = () => { setNote({ said: [soundWord(true, lists.speakers.length)], problem: false }); void playTrialSound(speaker).catch(() => setNote({ said: [soundWord(false, lists.speakers.length)], problem: true })); };
  return <><div className="e-check is-pair">
    <div><CameraTile name={say("tile.onlyYou")} voice="micOff">{picture ? <video ref={video} className="is-mirrored" autoPlay muted playsInline /> : undefined}</CameraTile>
      <Button wide icon="camera" off={running} word={say(running ? "settings.stopTrying" : "settings.tryDevices")} onPress={() => { if (running) { setNote(null); trial.stop(); } else start(); }} />
      {micOpen && <LevelMeter level={level} />}
      {deviceNews(faults).problems.length > 0 && <DeviceProblems faults={faults} tries={tries} onAgain={start} />}</div>
    <div>
      <DeviceSelect icon="mic" name={say("settings.mic")} none={say(emptyListWord("audioinput", faults.mic, found))} choices={lists.mics} chosen={chosenDevice(lists.mics, mic)} onChoose={(id) => tried(onDevice("mic", id), ["media.deviceFailed"])} />
      <DeviceSelect icon="camera" name={say("settings.camera")} none={say(emptyListWord("videoinput", faults.camera, found))} choices={lists.cameras} chosen={chosenDevice(lists.cameras, camera)} onChoose={(id) => tried(onDevice("camera", id), ["media.deviceFailed"])} />
      {lists.speakers.length > 0 && <DeviceSelect icon="sound" name={say("settings.speaker")} choices={lists.speakers} chosen={chosenDevice(lists.speakers, speaker)} onChoose={(id) => tried(onDevice("speaker", id), ["media.deviceFailed"])} />}
      <Button wide icon="play" word={say("settings.playSound")} onPress={play} />
    </div></div>
    {note && (note.problem ? <EntryProblem text={speak(say, note.said)} /> : <p role="status">{speak(say, note.said)}</p>)}
    <Choice<CameraBackgroundMode> look="short" nameShown name={say("settings.behindMe")} value={background} onChoose={(mode) => tried(onBackground(mode), ["media.behindFailed"])}
      answers={[{ value: "off", word: say("settings.behindReal") }, { value: "blur", word: say("settings.behindBlurred") }, { value: "image", word: say("settings.behindPicture") }]} />
    <Switch word={say("settings.lessNoise")} help={say(noiseFallback ? "set.noiseFallback" : "settings.lessNoiseHelp")} on={lessNoise} onChange={onLessNoise} />
    {line && <ConnectionTest {...line} />}
  </>;
}
