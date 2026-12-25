import type { ReactNode } from "react";
import { Choice, Switch } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { DeviceCheck, type DeviceCheckProps } from "./DeviceCheck";
import { PermissionSettings } from "./PermissionSettings";
import { CalmSwitch, LanguageChoice, LetterChoice, LightSetting } from "./ScreenSettings";

export type SettingsPart = "screen" | "sound" | "permissions" | "account";
interface OnOff { readonly on: boolean; change(on: boolean): void }
interface SettingsWindowProps {
  part: SettingsPart; onPart(part: SettingsPart): void;
  idle: OnOff; power: OnOff; skipWayIn: OnOff; devices: DeviceCheckProps;
  /** Password and Google. */
  account: ReactNode;
  onClose(): void;
}

/** Every setting, in four parts. In the office the panel "Settings" has the ones that people use often. */
export function SettingsWindow({ part, onPart, idle, power, skipWayIn, devices, account, onClose }: SettingsWindowProps) {
  const say = useWords();
  return <CalmDialog title={say("settings")} sub={say("settings.atOnce")} onClose={onClose}>
    <Choice<SettingsPart> look="tabs" name={say("settings")} value={part} onChoose={onPart} answers={[{ value: "screen", word: say("settings.screen") }, { value: "sound", word: say("settings.sound") }, { value: "permissions", word: say("set.permissions") }, { value: "account", word: say("settings.account") }]} />
    {part === "screen" && <><LetterChoice /><LanguageChoice /><LightSetting /><CalmSwitch />
      <Switch word={say("set.idle")} help={say("set.idleHelp")} on={idle.on} onChange={idle.change} />
      <Switch word={say("set.power")} help={say("set.powerHelp")} on={power.on} onChange={power.change} />
      <Switch word={say("wayIn.skip")} help={say("wayIn.skipHelp")} on={skipWayIn.on} onChange={skipWayIn.change} /></>}
    {part === "sound" && <DeviceCheck {...devices} />}
    {part === "permissions" && <PermissionSettings />}
    {part === "account" && account}
  </CalmDialog>;
}
