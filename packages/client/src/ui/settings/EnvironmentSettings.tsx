import { useSyncExternalStore } from "react";
import { environmentSettings, type EnvironmentLighting, type EnvironmentQuality, type EnvironmentWeather } from "../../settings/environmentSettings";
import { Choice } from "../kit";
import { useWords } from "../words/useWords";

/** Scene preferences apply immediately to either map renderer. */
export function EnvironmentSettings() {
  const say = useWords();
  const value = useSyncExternalStore(environmentSettings.subscribe, environmentSettings.get, environmentSettings.get);
  return <section aria-label={say("environment.title")}>
    <h3>{say("environment.title")}</h3>
    <p>{say("environment.help")}</p>
    <Choice<EnvironmentQuality> name={say("environment.quality")} nameShown value={value.quality}
      onChoose={quality => environmentSettings.change({ quality })}
      answers={(["auto", "low", "medium", "high", "ultra"] as const).map(choice => ({ value: choice, word: say(`environment.${choice}`) }))} />
    <p>{say("environment.autoHelp")}</p>
    <Choice<EnvironmentWeather> name={say("environment.weather")} nameShown value={value.weather}
      onChoose={weather => environmentSettings.change({ weather })}
      answers={(["auto", "clear", "rain", "fog"] as const).map(choice => ({ value: choice, word: say(`environment.${choice}`) }))} />
    <Choice<EnvironmentLighting> name={say("environment.lighting")} nameShown value={value.lighting}
      onChoose={lighting => environmentSettings.change({ lighting })}
      answers={(["cycle", "day", "sunset", "night"] as const).map(choice => ({ value: choice, word: say(`environment.${choice}`) }))} />
  </section>;
}
