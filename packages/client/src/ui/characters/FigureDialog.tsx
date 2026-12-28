import { KENNEY_PET_IDS, type KenneyPetId } from "@gammyverse/shared";
import { petLabel } from "../../assets/petNames";
import { boxModelThumbnailUrl } from "../../world/map2d/boxModelThumbnail";
import { CharacterPreview } from "./CharacterPreview";
import { Button, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { CharacterPicker } from "./CharacterPicker";
import { PersonalUploadsPanel, type PersonalUploads } from "./PersonalUploads";
import type { FigureId } from "./figureDetails";

export type { PersonalAvatarModel } from "./PersonalUploads";
interface FigureDialogProps {
  endpoint: string; shown: { id: FigureId; label: string; source: string; preview: string | null }; draft: FigureId | null; current: FigureId; pet: KenneyPetId | "";
  uploads: PersonalUploads; error: string | null; saving: boolean; changed: boolean;
  onChoose(id: FigureId): void; /** A pet is used at once. */ onPet(pet: KenneyPetId | ""): void; onSave(): void; onClose(): void;
}

/** How others see me, and the pet that walks with me. */
export function FigureDialog({ endpoint, shown, draft, current, pet, uploads, error, saving, changed, onChoose, onPet, onSave, onClose }: FigureDialogProps) {
  const say = useWords();
  return <CalmDialog title={say("figure.title")} width="wide" onClose={() => { if (!saving && !uploads.adding) onClose(); }} foot={<>
    {error && <p className="k-problem" role="alert"><Icon name="warn" />{error}</p>}
    <Button wide kind="main" icon="tick" word={say("figure.save")} busy={saving || uploads.adding || uploads.ownBusy} stopped={!changed} onPress={onSave} />
  </>}>
    <section className="figure-shown"><CharacterPreview characterId={shown.id} endpoint={endpoint} label={shown.label} fallbackImage={shown.preview}><p><strong>{shown.label}</strong><br />{shown.source}</p></CharacterPreview></section>
    <CharacterPicker value={draft} currentCharacterId={current} onChange={onChoose} />
    <PersonalUploadsPanel uploads={uploads} chosen={draft} current={current} busy={saving} onChoose={onChoose} />
    <section className="calm-part"><h3>{say("figure.pet")}</h3>
      <div className="figure-pets" role="group" aria-label={say("figure.pet")}>
        <button type="button" className={`k-row${pet ? "" : " is-chosen"}`} aria-pressed={!pet} onClick={() => onPet("")}><Icon name="close" /><span>{say("figure.noPet")}</span></button>
        {KENNEY_PET_IDS.map((id) => <button type="button" key={id} className={`k-row${pet === id ? " is-chosen" : ""}`} aria-pressed={pet === id} onClick={() => onPet(id)}><img src={boxModelThumbnailUrl(id) ?? ""} alt="" loading="lazy" /><span>{petLabel(id)}</span></button>)}
      </div>
    </section>
  </CalmDialog>;
}
