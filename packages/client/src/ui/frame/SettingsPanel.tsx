import { useEffect, useRef, useState } from "react";
import { CalmSwitch, LanguageChoice, LetterChoice, LightSetting } from "../settings/ScreenSettings";
import { useWords } from "../words/useWords";
import { Button, CameraTile, Choice, Icon, Pages, Panel, PanelPart, Switch, type IconName } from "../kit";
import { useFrame, useMainPlace, useRoom, useViews, useWishes } from "./frameContext";
import type { Behind, DeviceChoice } from "./frameState";
import type { OtherTool } from "./frameWishes";
import { LEVEL_BOXES, LEVEL_KEPT_MS, levelBoxes, levelWord } from "./soundLevel";

type Tab = "screen" | "sound" | "account";

export function SettingsPanel() {
  const say = useWords(), wishes = useWishes(), { phone, wide, tight } = useRoom(), main = useMainPlace(), [tab, setTab] = useState<Tab>("sound"), close = () => wishes.open(null);
  const icon = (name: IconName) => wide ? name : undefined;
  return <Panel width="wide" title={say("settings")} onClose={close} foot={<>{!phone && <span>{say("settings.atOnce")}</span>}<Button wide={phone} kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say("done")} onPress={close} /></>}>
    <Choice<Tab> look="tabs" name={say("settings")} value={tab} onChoose={setTab} answers={[{ value: "screen", word: say("settings.screen"), icon: icon("screen") }, { value: "sound", word: say(tight ? "settings.soundShort" : "settings.sound"), icon: icon("mic") }, { value: "account", word: say("settings.account"), icon: icon("person") }]} />
    {tab === "screen" ? <Pages count="pages"><LetterChoice /><LanguageChoice /><LightSetting /><CalmSwitch /><MoreSettings icon="settings" word="settings.moreScreen" tool="moreSettings" /></Pages> : tab === "sound" ? <SoundAndCamera /> : <AccountTools />}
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
  // The trial starts with a press, so that no camera light surprises anybody, and ends with this part.
  const end = useRef(wishes.tryDevices);
  useEffect(() => { const run = end.current; return () => run(false); }, []);
  const trial = <div className="f-trial"><CameraTile name={say("tile.onlyYou")} voice="micOff">{trying && cameras.length > 0 ? views.trialCamera() : undefined}</CameraTile>
    <Button wide icon="camera" off={trying} word={say(trying ? "settings.stopTrying" : "settings.tryDevices")} onPress={() => wishes.tryDevices(!trying)} /></div>;
  const picker = <Device icon="camera" name={say("settings.camera")} choices={cameras} chosen={camera} onChoose={(id) => wishes.chooseDevice("camera", id)} />;
  const behindMe = <Choice<Behind> look="short" nameShown name={say("settings.behindMe")} value={behind} onChoose={wishes.setBehind}
    answers={[{ value: "real", word: say("settings.behindReal") }, { value: "blurred", word: say("settings.behindBlurred") }, { value: "picture", word: say("settings.behindPicture") }]} />;
  return <Pages count="pages">
    {phone ? trial : <div className="f-mirror">{trial}<div>{picker}{behindMe}</div></div>}
    {phone && picker}
    {phone && behindMe}
    <PanelPart><Device icon="mic" name={say("settings.mic")} choices={mics} chosen={mic} onChoose={(id) => wishes.chooseDevice("mic", id)} />{trying && <Meter />}</PanelPart>
    <PanelPart><div className="f-line is-low">
      <Device icon="sound" name={say("settings.speaker")} choices={speakers} chosen={speaker} onChoose={(id) => wishes.chooseDevice("speaker", id)} />
      <Button icon="play" word={say("settings.playSound")} onPress={() => wishes.playSound()} />
    </div></PanelPart>
    <PanelPart>
      <Switch word={say("settings.lessNoise")} help={say("settings.lessNoiseHelp")} on={lessNoise} onChange={wishes.setLessNoise} />
      <Switch word={say("settings.messageSound")} on={messageSound} onChange={wishes.setMessageSound} />
      <MoreSettings icon="lock" word="settings.permissions" tool="permissions" />
      <MoreSettings icon="line" word="check.start" tool="connection" />
    </PanelPart>
  </Pages>;
}

/** What few people change has a window of its own. */
function MoreSettings({ icon, word, tool }: { icon: IconName; word: "settings.moreScreen" | "settings.permissions" | "check.start"; tool: OtherTool }) {
  const say = useWords(), wishes = useWishes();
  return <Button wide="start" icon={icon} word={say(word)} onPress={() => wishes.openTool(tool)} />;
}

/** The list of the computer itself: it can be read out, searched by typing, and used with one thumb on a phone. */
function Device({ icon, name, choices, chosen, onChoose }: { icon: IconName; name: string; choices: readonly DeviceChoice[]; chosen: string; onChoose(id: string): void }) {
  const say = useWords();
  return <label className="f-device"><span className="k-choice-name">{name}</span><span className="k-field"><Icon name={icon} /><select value={chosen} onChange={(event) => onChoose(event.target.value)}>{choices.length === 0 && <option value="">{say("settings.noDevice")}</option>}{choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}</select><Icon name="down" /></span></label>;
}

/** The only part that is drawn when the level changes. */
function Meter() {
  const say = useWords(), boxes = useFrame((state) => levelBoxes(state.settings.level)), level = useFrame((state) => state.settings.level), loudest = useRef<{ level: number; atMs: number }[]>([]), nowMs = performance.now();
  loudest.current = [...loudest.current.filter((moment) => nowMs - moment.atMs < LEVEL_KEPT_MS), { level, atMs: nowMs }];
  const word = levelWord(Math.max(...loudest.current.map((moment) => moment.level)));
  return <div className="f-meter"><span>{say("settings.saySomething")}</span><span className="f-meter-boxes" role="meter" aria-label={say("settings.mic")} aria-valuemin={0} aria-valuemax={LEVEL_BOXES} aria-valuenow={boxes}>{Array.from({ length: LEVEL_BOXES }, (_, at) => <i key={at} className={at < boxes ? "is-on" : ""} />)}</span><strong>{say(word)}</strong></div>;
}

function AccountTools() {
  const say = useWords(), wishes = useWishes(), account = useFrame((state) => state.account), tool = (icon: IconName, word: string, name: Parameters<typeof wishes.account>[0]) => <Button wide="start" icon={icon} word={word} onPress={() => wishes.account(name)} />;
  return <Pages count="pages"><p className="f-text">{say("account.signedInAs", { name: account.signInName })}</p>{tool("person", say("account.name"), "name")}{tool("lock", say("account.password"), "password")}{!account.google && tool("link", say("account.google"), "google")}{account.mayInstall && tool("download", say("account.install"), "install")}{tool("leave", say("settings.signOut"), "signOut")}</Pages>;
}
