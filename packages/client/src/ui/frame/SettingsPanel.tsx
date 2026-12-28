import { IconButton } from "../kit/IconButton";
import { useEffect, useRef, useState } from "react";
import { CalmSwitch, LanguageChoice, LetterChoice, LightSetting } from "../settings/ScreenSettings";
import { useWords } from "../words/useWords";
import { Button, CameraTile, Choice, Panel, PanelPart, Switch, type IconName } from "../kit";
import { DeviceSelect, LevelMeter } from "./DeviceParts";
import { useFrame, useMainPlace, useRoom, useViews, useWishes } from "./frameContext";
import { DeviceProblems } from "../settings/DeviceProblems";
import { deviceNews } from "../settings/deviceState";
import type { Behind } from "./frameState";
import type { OtherTool } from "./frameWishes";

type Tab = "screen" | "sound";

export function SettingsPanel() {
  const say = useWords(), wishes = useWishes(), { phone, wide, tight } = useRoom(), main = useMainPlace(), [tab, setTab] = useState<Tab>("sound"), close = () => wishes.open(null);
  const icon = (name: IconName) => wide ? name : undefined;
  return <Panel width="wide" title={say("settings")} onClose={close} foot={<>{!phone && <span>{say("settings.atOnce")}</span>}<Button wide={phone} kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say("done")} onPress={close} /></>}>
    <Choice<Tab> look="tabs" name={say("settings")} value={tab} onChoose={setTab} answers={[{ value: "screen", word: say("settings.screen"), icon: icon("screen") }, { value: "sound", word: say(tight ? "settings.soundShort" : "settings.sound"), icon: icon("mic") }]} />
    {tab === "screen" ? <div className="f-settings-list"><LetterChoice /><LanguageChoice /><LightSetting /><CalmSwitch /><MoreSettings icon="settings" word="settings.moreScreen" tool="moreSettings" /></div> : <SoundAndCamera />}
  </Panel>;
}

function SoundAndCamera() {
  const say = useWords();
  const wishes = useWishes();
  const views = useViews();
  const { phone } = useRoom();
  const cameras = useFrame((state) => state.settings.cameras);
  const camera = useFrame((state) => state.settings.camera);
  const mics = useFrame((state) => state.settings.mics);
  const mic = useFrame((state) => state.settings.mic);
  const speakers = useFrame((state) => state.settings.speakers);
  const speaker = useFrame((state) => state.settings.speaker);
  const behind = useFrame((state) => state.settings.behind);
  const lessNoise = useFrame((state) => state.settings.lessNoise);
  const messageSound = useFrame((state) => state.settings.messageSound);
  const trying = useFrame((state) => state.settings.trying);
  const { micOpen, faults, tries } = useFrame((state) => state.settings.trial);
  const noCamera = useFrame((state) => state.settings.noCamera);
  const noMic = useFrame((state) => state.settings.noMic);
  const problems = deviceNews(faults).problems;
  // The trial starts with a press, so that no camera light surprises anybody, and ends with this part.
  const end = useRef(wishes.tryDevices);
  useEffect(() => { const run = end.current; return () => run(false); }, []);
  const trial = <div className="f-trial"><CameraTile name={say("tile.onlyYou")} voice="micOff">{trying && cameras.length > 0 ? views.trialCamera() : undefined}</CameraTile>
    <Button wide icon="camera" off={trying} word={say(trying ? "settings.stopTrying" : "settings.tryDevices")} onPress={() => wishes.tryDevices(!trying)} /></div>;
  const picker = <DeviceSelect icon="camera" name={say("settings.camera")} none={say(noCamera)} choices={cameras} chosen={camera} onChoose={(id) => wishes.chooseDevice("camera", id)} />;
  const behindMe = <Choice<Behind> look="short" nameShown name={say("settings.behindMe")} value={behind} onChoose={wishes.setBehind}
    answers={[{ value: "real", word: say("settings.behindReal") }, { value: "blurred", word: say("settings.behindBlurred") }, { value: "picture", word: say("settings.behindPicture") }]} />;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { if (problems.length && list.current) list.current.scrollTop = 0; }, [tries, problems.length]);
  return <div ref={list} className="f-settings-list">
    {problems.length > 0 && <DeviceProblems faults={faults} tries={tries} onAgain={() => wishes.tryDevices(true)} />}
    {phone ? trial : <div className="f-mirror">{trial}<div>{picker}{behindMe}</div></div>}
    {phone && picker}
    {phone && behindMe}
    <PanelPart><DeviceSelect icon="mic" name={say("settings.mic")} none={say(noMic)} choices={mics} chosen={mic} onChoose={(id) => wishes.chooseDevice("mic", id)} />{micOpen && <Meter />}</PanelPart>
    <PanelPart><div className="f-speaker-test">
      <DeviceSelect icon="sound" name={say("settings.speaker")} choices={speakers} chosen={speaker} onChoose={(id) => wishes.chooseDevice("speaker", id)} />
      <IconButton icon="play" word={say("settings.playSound")} onPress={() => wishes.playSound()} />
    </div></PanelPart>
    <PanelPart>
      <Switch word={say("settings.lessNoise")} help={say("settings.lessNoiseHelp")} on={lessNoise} onChange={wishes.setLessNoise} />
      <Switch word={say("settings.messageSound")} on={messageSound} onChange={wishes.setMessageSound} />
      <MoreSettings icon="lock" word="settings.permissions" tool="permissions" />
      <MoreSettings icon="line" word="check.start" tool="connection" />
    </PanelPart>
  </div>;
}

/** What few people change has a window of its own. */
function MoreSettings({ icon, word, tool }: { icon: IconName; word: "settings.moreScreen" | "settings.permissions" | "check.start"; tool: OtherTool }) {
  const say = useWords(), wishes = useWishes();
  return <Button wide="start" icon={icon} word={say(word)} onPress={() => wishes.openTool(tool)} />;
}

/** The only part that is drawn when the level changes. */
const Meter = () => <LevelMeter level={useFrame((state) => state.settings.level)} />;
