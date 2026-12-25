import { useState } from "react";
import { personSettings, usePersonSettings, useShownSettings } from "../../settings/browserSettings";
import type { Language, LetterSize, LightChoice } from "../../settings/personSettings";
import { Button } from "../kit/Button";
import { Choice } from "../kit/Choice";
import { Switch } from "../kit/Switch";
import { useWords } from "../words/useWords";

/** The size of the letters. It changes with the press, so the answers show themselves what they do. */
export function LetterChoice({ short = false }: { short?: boolean }) {
  const say = useWords(), { letters } = usePersonSettings();
  return <Choice<LetterSize> look={short ? "short" : "answers"} name={say("settings.letters")} nameShown value={letters} onChoose={(chosen) => personSettings.change({ letters: chosen })}
    answers={[{ value: 100, word: say("settings.letters100") }, { value: 125, word: say("settings.letters125") }, { value: 150, word: say("settings.letters150") }]} />;
}

/** Each language stands here in its own words, so everybody finds it. */
export function LanguageChoice({ help = true }: { help?: boolean }) {
  const say = useWords(), { language } = useShownSettings();
  return <div className="k-choice"><Choice<Language> name={say("settings.language")} nameShown value={language} onChoose={(chosen) => personSettings.change({ language: chosen })} answers={[{ value: "th", word: "ไทย" }, { value: "en", word: "English" }]} />
    {help && <span>{say("settings.languageSoon")}</span>}</div>;
}

export function LightChoiceRow({ light, onChoose }: { light: LightChoice; onChoose(light: LightChoice): void }) {
  const say = useWords();
  return <Choice<LightChoice> name={say("settings.light")} nameShown value={light} onChoose={onChoose}
    answers={[{ value: "day", word: say("settings.day"), icon: "sun" }, { value: "evening", word: say("settings.evening"), icon: "moon" }, { value: "computer", word: say("settings.likeComputer"), icon: "screen" }]} />;
}
export const LightSetting = () => <LightChoiceRow light={usePersonSettings().light} onChoose={(light) => personSettings.change({ light })} />;

export function CalmSwitch() {
  const say = useWords(), { calm } = useShownSettings();
  return <Switch word={say("settings.calm")} help={say("settings.calmHelp")} on={calm} onChange={(on) => personSettings.change({ calm: on })} />;
}

/** On the older settings window, until the panel "Settings" of the new frame takes over. Colours stand in its part "Theme". */
export const ScreenSettingsInOldWindow = () => <div className="k-area k-in-older-screen"><LetterChoice /><LanguageChoice /><CalmSwitch /></div>;

/**
 * On top of every step of the way in: what somebody needs before they can read the rest. One button in both languages, so that name,
 * password and "Sign in" stay in the window with large letters too. Each button inside says what it changes to.
 */
export function EntrySettings() {
  const say = useWords(), { language, light } = useShownSettings(), other: Language = language === "th" ? "en" : "th", [open, setOpen] = useState(false);
  return <div className="k-area k-in-older-screen"><Button wide icon="settings" opens={open} word={say("entry.lettersAndLanguage")} after={<span lang={other}>· {other === "th" ? "ภาษา" : "Language"}</span>} onPress={() => setOpen(!open)} />{open && <><LetterChoice short /><div className="k-choice-row">
    <Button word={other === "th" ? "ไทย" : "English"} words={["ไทย", "English"]} onPress={() => personSettings.change({ language: other })} />
    <Button icon={light === "day" ? "moon" : "sun"} word={say(light === "day" ? "settings.evening" : "settings.day")} words={[say("settings.evening"), say("settings.day")]} onPress={() => personSettings.change({ light: light === "day" ? "evening" : "day" })} />
  </div></>}</div>;
}
