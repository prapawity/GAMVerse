import { Choice, Switch } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { DeviceCheck, type DeviceCheckProps } from "./DeviceCheck";
import { PermissionSettings } from "./PermissionSettings";
import { CalmSwitch, LanguageChoice, LetterChoice, LightSetting } from "./ScreenSettings";
import { EnvironmentSettings } from "./EnvironmentSettings";

export type SettingsPart = "screen" | "sound" | "permissions";
interface OnOff { readonly on: boolean; change(on: boolean): void }
interface SettingsWindowProps {
  part: SettingsPart; onPart(part: SettingsPart): void;
  idle: OnOff; power: OnOff; skipWayIn: OnOff; devices: DeviceCheckProps;
  onClose(): void;
}

/** Device and display preferences. In the office the panel "Settings" has the ones that people use often. */
export function SettingsWindow({ part, onPart, idle, power, skipWayIn, devices, onClose }: SettingsWindowProps) {
  const say = useWords();
  return <CalmDialog variant="preferences" title={say("settings")} onClose={onClose}>
    <Choice<SettingsPart> look="tabs" name={say("settings")} value={part} onChoose={onPart} answers={[{ value: "screen", word: say("settings.screen") }, { value: "sound", word: say("set.devices") }, { value: "permissions", word: say("set.permissions") }]} />
    <div key={part} className={`preference-content preference-${part}`}>
    {part === "screen" && <>
      <LetterChoice short numeric /><LanguageChoice /><LightSetting />
      <details className="preference-more"><summary>{say("set.advanced")}</summary>
      <CalmSwitch />
      <Switch word={say("set.idle")} help={say("set.idleHelp")} on={idle.on} onChange={idle.change} />
      <Switch word={say("set.power")} help={say("set.powerHelp")} on={power.on} onChange={power.change} />
      <EnvironmentSettings />
      <Switch word={say("wayIn.skip")} help={say("set.skipHelp")} on={skipWayIn.on} onChange={skipWayIn.change} /></details></>}
    {part === "sound" && <DeviceCheck {...devices} />}
    {part === "permissions" && <PermissionSettings />}
    </div>
  </CalmDialog>;
}
