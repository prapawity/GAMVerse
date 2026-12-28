import { VoiceSample } from "./VoiceSampleControls";
import { DeviceCheckLayout } from "./DeviceCheckLayout";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { DeviceSelect, LevelMeter } from "../frame/DeviceParts";
import { Button, CameraTile, Choice, Switch } from "../kit";
import type { CameraBackgroundMode } from "../media/cameraBackground";
import { ConnectionTest, type ConnectionTestProps } from "../media/ConnectionTest";
import type { MicrophoneInUse } from "../media/microphoneCare";
import { chosenDevice, deviceLists } from "../office/devices";
import { browserTrial, DeviceTrial } from "../office/deviceTrial";
import { besideTalk } from "../office/talkMicTrial";
import { playTrialSound } from "../office/trialSound";
import { speak, type Said } from "../frame/said";
import { useWords } from "../words/useWords";
import { DeviceProblems } from "./DeviceProblems";
import { deviceNews, emptyListWord, soundWord } from "./deviceState";
import { NOT_TRIED, trialListener, trialRuns } from "./trialState";

export interface DeviceCheckProps {
  entryAside?: ReactNode;
  camera: string; mic: string; speaker: string; background: CameraBackgroundMode; lessNoise: boolean;
  /** Our own filter does not run on this computer. */
  noiseFallback: boolean;
  /** My mic is on in a talk; this window also opens inside the office. */
  micOn: boolean; micInUse(): MicrophoneInUse | null;
  /** The office whose line can be tried; without one there is no test. */
  line?: ConnectionTestProps;
  onDevice(kind: "mic" | "camera" | "speaker", id: string): Promise<void>; onBackground(mode: CameraBackgroundMode): Promise<void>; onLessNoise(on: boolean): void;
}
const maySpeaker = () => typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

/** Mic, camera and speaker of this computer. The trial starts with a press, so that no camera light surprises anybody, and nothing is sent. */
export function DeviceCheck({ entryAside, camera, mic, speaker, background, lessNoise, noiseFallback, micOn, micInUse, line, onDevice, onBackground, onLessNoise }: DeviceCheckProps) {
  const say = useWords(), [found, setFound] = useState<readonly MediaDeviceInfo[]>([]), [picture, setPicture] = useState<MediaStream | null>(null), [level, setLevel] = useState(0), [shown, setShown] = useState(NOT_TRIED), { micOpen, faults, tries } = shown, [note, setNote] = useState<{ said: Said; problem: boolean } | null>(null), video = useRef<HTMLVideoElement>(null);
  const look = useMemo(() => () => { void navigator.mediaDevices?.enumerateDevices().then(setFound, () => undefined); }, []);
  const [trial] = useState(() => new DeviceTrial(besideTalk(browserTrial, micInUse), trialListener({ change: setShown, picture: setPicture, level: setLevel, opened: look })));
  const chosen = { camera, mic, background };
  useEffect(() => {
    look();
    navigator.mediaDevices?.addEventListener("devicechange", look);
    return () => { navigator.mediaDevices?.removeEventListener("devicechange", look); trial.stop(); };
  }, [look, trial]);
  useEffect(() => { void trial.again(chosen); }, [trial, camera, mic, background, micOn]);
  useEffect(() => { if (video.current) video.current.srcObject = picture; }, [picture]);
  const lists = deviceLists(found, { camera: say("settings.camera"), mic: say("settings.mic"), speaker: say("settings.speaker") }, maySpeaker()), running = trialRuns(shown);
  const start = () => { setNote(null); void trial.start(chosen); };
  const tried = (work: Promise<void>, said: Said) => { setNote(null); void work.catch(() => setNote({ said, problem: true })); };
  const play = () => { setNote({ said: [soundWord(true, lists.speakers.length)], problem: false }); void playTrialSound(speaker).catch(() => setNote({ said: [soundWord(false, lists.speakers.length)], problem: true })); };
  const preview = <CameraTile name={say("tile.onlyYou")} voice="micOff">{picture ? <video ref={video} className="is-mirrored" autoPlay muted playsInline /> : undefined}</CameraTile>;
  const trialControl = <Button wide icon="camera" off={running} word={say(running ? "wayIn.stopDevices" : "wayIn.tryDevices")} onPress={() => { if (running) { setNote(null); trial.stop(); } else start(); }} />;
  const previewStatus = <>
      {micOpen && <LevelMeter level={level} />}
      {deviceNews(faults).problems.length > 0 && <DeviceProblems faults={faults} tries={tries} onAgain={start} />}</>;
  const devices = <div>
      <DeviceSelect icon="mic" name={say("settings.mic")} none={say(emptyListWord("audioinput", faults.mic, found))} choices={lists.mics} chosen={chosenDevice(lists.mics, mic)} onChoose={(id) => tried(onDevice("mic", id), ["media.deviceFailed"])} />
      <DeviceSelect icon="camera" name={say("settings.camera")} none={say(emptyListWord("videoinput", faults.camera, found))} choices={lists.cameras} chosen={chosenDevice(lists.cameras, camera)} onChoose={(id) => tried(onDevice("camera", id), ["media.deviceFailed"])} />
      {lists.speakers.length > 0 && <DeviceSelect icon="sound" name={say("settings.speaker")} choices={lists.speakers} chosen={chosenDevice(lists.speakers, speaker)} onChoose={(id) => tried(onDevice("speaker", id), ["media.deviceFailed"])} />}
      {micOn ? <Button wide icon="play" word={say("settings.playSound")} onPress={play} /> : <VoiceSample mic={mic} speaker={speaker} reduce={lessNoise && !noiseFallback} playTone={play} onStart={() => setNote(null)} />}
    </div>;
  const status = note && (note.problem ? <EntryProblem text={speak(say, note.said)} /> : <p role="status">{speak(say, note.said)}</p>);
  const backdrop = <Choice<CameraBackgroundMode> look="short" nameShown name={say("settings.behindMe")} value={background} onChoose={(mode) => tried(onBackground(mode), ["media.behindFailed"])}
      answers={[{ value: "off", word: say("settings.behindReal") }, { value: "blur", word: say("settings.behindBlurred") }, { value: "image", word: say("settings.behindPicture") }]} />;
  const noise = <Switch word={say("settings.lessNoise")} help={noiseFallback ? say("set.noiseFallback") : "RNNoise"} on={lessNoise} onChange={onLessNoise} />;
  return <DeviceCheckLayout entryAside={entryAside} preview={preview} trial={trialControl} previewStatus={previewStatus} devices={devices} note={status} background={backdrop} noise={noise} line={line && <ConnectionTest {...line} />} />;
}
