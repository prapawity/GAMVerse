import { useEffect, useRef, useState } from "react";
import { personSettings, usePersonSettings, useShownSettings } from "../../settings/browserSettings";
import type { Language, LetterSize, LightChoice } from "../../settings/personSettings";
import { Button } from "../kit/Button";
import { Choice } from "../kit/Choice";
import { Switch } from "../kit/Switch";
import { useWords } from "../words/useWords";

/** The size of the letters. It changes with the press, so the answers show themselves what they do. */
export function LetterChoice({ short = false, numeric = false }: { short?: boolean; numeric?: boolean }) {
  const say = useWords(), { letters } = usePersonSettings();
  return <Choice<LetterSize> look={short ? "short" : "answers"} name={say("settings.letters")} nameShown value={letters} onChoose={(chosen) => personSettings.change({ letters: chosen })}
    answers={[{ value: 100, word: numeric ? "100%" : say("settings.letters100") }, { value: 125, word: numeric ? "125%" : say("settings.letters125") }, { value: 150, word: numeric ? "150%" : say("settings.letters150") }]} />;
}

/** Each language stands here in its own words, so everybody finds it. */
export function LanguageChoice() {
  const say = useWords(), { language } = useShownSettings();
  return <Choice<Language> name={say("settings.language")} nameShown value={language} onChoose={(chosen) => personSettings.change({ language: chosen })} answers={[{ value: "th", word: "ไทย" }, { value: "en", word: "English" }]} />;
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

/**
 * On top of every page of the way in: what somebody needs before they can read the rest. Its button says both languages, so that
 * nobody has to know the one in which the page came up.
 */
export function EntrySettings() {
  const say = useWords(), { language } = useShownSettings(), other: Language = language === "th" ? "en" : "th", [open, setOpen] = useState(false), place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const leave = (event: Event) => { if (event instanceof KeyboardEvent ? event.key === "Escape" : event.target instanceof Node && !place.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("keydown", leave);
    return () => { document.removeEventListener("pointerdown", leave); document.removeEventListener("keydown", leave); };
  }, [open]);
  return <div ref={place} className="e-letters" data-hint={say("entry.lettersAndLanguage")}><Button icon="settings" opens={open} label={say("entry.lettersAndLanguage")} word={say("entry.lettersAndLanguage")} after={<span lang={other}>{other === "th" ? "ภาษา" : "Language"}</span>} onPress={() => setOpen(!open)} />
    {open && <div className="e-letters-sheet"><LetterChoice short /><LanguageChoice /><LightSetting /></div>}</div>;
}
