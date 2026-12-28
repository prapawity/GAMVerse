import { figureThumbnail } from "../../world/map2d/figureThumbnail";
import { CharacterPreview } from "./CharacterPreview";
import { EntryCard, EntryPage, EntryProblem } from "../entry/EntryPage";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { FirstFigurePicker } from "./FirstFigurePicker";
import { figureDetails, type FigureId } from "./figureDetails";
import { figureNameParts } from "./figureNames";
import { PersonalUploadsPanel, type PersonalUploads } from "./PersonalUploads";

interface FirstFigureProps { endpoint: string; shown: FigureId; chosen: FigureId | null; current?: FigureId | null; uploads: PersonalUploads; busy: boolean; error: string | null; /** Leads to the pages for the whole system, which work without a figure. */ maintainer: boolean; onChoose(id: FigureId): void; onGoOn(): void; onCancel?(): void }

/** The first time: how others see me. The office refuses everybody without a figure. */
export function FirstFigure({ endpoint, shown, chosen, current = null, uploads, busy, error, maintainer, onChoose, onGoOn, onCancel }: FirstFigureProps) {
  const say = useWords(), pending = busy || uploads.adding || uploads.ownBusy, { label, source, preview } = figureDetails(shown, uploads.own, figureThumbnail), parts = figureNameParts(label);
  return <EntryPage><EntryCard className="first-figure-card" wide title={say("figure.first")} sub={say("figure.firstText")} foot={<>
    {onCancel && <Button icon="back" word={say("back")} busy={busy || uploads.adding} onPress={onCancel} />}
    {maintainer && <Button icon="help" word={say("mine.system")} busy={busy} onPress={() => window.location.assign("/maintainer")} />}
    <Button kind="main" icon="right" word={say("entry.goOn")} busy={pending} why={chosen ? undefined : say("figure.chooseFirst")} onPress={onGoOn} />
  </>}>
    {error && <EntryProblem text={error} />}
    <div className="first-figure-layout">
      <CharacterPreview characterId={shown} endpoint={endpoint} label={label} fallbackImage={preview}><h2>{parts.name}</h2>{parts.occupation && <p>{parts.occupation}</p>}{source && <p className="first-figure-move">{source}</p>}{shown.startsWith("custom-") && <p>{say("figure.customPreview")}</p>}</CharacterPreview>
      <div className="first-figure-choices">
        <PersonalUploadsPanel uploads={uploads} chosen={chosen} current={current} busy={busy} onChoose={onChoose} />
        <FirstFigurePicker value={chosen} current={current} busy={pending} onChoose={onChoose} />
      </div>
    </div>
  </EntryCard></EntryPage>;
}
