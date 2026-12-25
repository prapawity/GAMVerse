import type { KenneyCharacterId } from "@gammyverse/shared";
import { CharacterPreview3D } from "../../world/CharacterPreview3D";
import { EntryCard, EntryPage, EntryProblem } from "../entry/EntryPage";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { CharacterPicker } from "./CharacterPicker";
import { figureDetails, type FigureId } from "./figureDetails";

interface FirstFigureProps { endpoint: string; shown: FigureId; chosen: FigureId | null; busy: boolean; error: string | null; /** Leads to the pages for the whole system, which work without a figure. */ maintainer: boolean; onChoose(id: KenneyCharacterId): void; onGoOn(): void }

/** The first time: how others see me. The office refuses everybody without a figure. */
export function FirstFigure({ endpoint, shown, chosen, busy, error, maintainer, onChoose, onGoOn }: FirstFigureProps) {
  const say = useWords(), { label, source, preview } = figureDetails(shown, []);
  return <EntryPage><EntryCard wide title={say("figure.first")} sub={say("figure.firstText")} foot={<>
    {maintainer && <Button icon="help" word={say("mine.system")} onPress={() => window.location.assign("/maintainer")} />}
    <Button kind="main" icon="right" word={say("entry.goOn")} busy={busy} why={chosen ? undefined : say("figure.chooseFirst")} onPress={onGoOn} />
  </>}>
    {error && <EntryProblem text={error} />}
    <div className="e-figure"><CharacterPreview3D characterId={shown} endpoint={endpoint} label={label} fallbackImage={preview} /><p><strong>{label}</strong><br />{source}</p></div>
    <CharacterPicker value={chosen} currentCharacterId={null} onChange={onChoose} />
  </EntryCard></EntryPage>;
}
