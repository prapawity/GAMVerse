import { useRef, type ChangeEvent } from "react";
import { CHARACTER_MODEL_MAX_MIB, KENNEY_PET_IDS, type KenneyCharacterId, type KenneyPetId } from "@gammyverse/shared";
import { petLabel } from "../../assets/petNames";
import { boxModelThumbnailUrl } from "../../world/map2d/boxModelThumbnail";
import { CharacterPreview3D } from "../../world/CharacterPreview3D";
import { Button, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { CharacterPicker } from "./CharacterPicker";

export type PersonalAvatarModel = { id: `custom-${string}`; label: string; modelUrl: string };
type FigureId = KenneyCharacterId | PersonalAvatarModel["id"];
interface FigureDialogProps {
  endpoint: string; shown: { id: FigureId; label: string; source: string; preview: string | null }; draft: FigureId | null; current: FigureId; pet: KenneyPetId | "";
  own: readonly PersonalAvatarModel[]; ownBusy: boolean; ownError: string | null; adding: boolean; error: string | null; saving: boolean; changed: boolean;
  onChoose(id: FigureId): void; onAdd(event: ChangeEvent<HTMLInputElement>): void; onRemove(model: PersonalAvatarModel): void; /** A pet is used at once. */ onPet(pet: KenneyPetId | ""): void; onSave(): void; onClose(): void;
}

/** How others see me, and the pet that walks with me. */
export function FigureDialog({ endpoint, shown, draft, current, pet, own, ownBusy, ownError, adding, error, saving, changed, onChoose, onAdd, onRemove, onPet, onSave, onClose }: FigureDialogProps) {
  const say = useWords(), file = useRef<HTMLInputElement>(null);
  return <CalmDialog title={say("figure.title")} width="wide" onClose={onClose} foot={<>
    {error && <p className="k-problem" role="alert"><Icon name="warn" />{error}</p>}
    <Button wide kind="main" icon="tick" word={say("figure.save")} busy={saving} stopped={!changed} onPress={onSave} />
  </>}>
    <section className="figure-shown"><CharacterPreview3D characterId={shown.id} endpoint={endpoint} label={shown.label} fallbackImage={shown.preview} /><p><strong>{shown.label}</strong>{shown.source}<small>{say("figure.turn")}</small></p></section>
    <CharacterPicker value={draft} currentCharacterId={current} onChange={onChoose} />
    <section className="calm-part"><h3>{say("figure.own")}</h3><p>{say("figure.ownHelp", { size: CHARACTER_MODEL_MAX_MIB })}</p>
      {ownBusy && <p role="status">{say("figure.loading")}</p>}
      {ownError && <p className="k-problem" role="alert"><Icon name="warn" />{ownError}</p>}
      {own.length > 0 && <ul className="calm-list">{own.map((model) => { const used = draft === model.id || current === model.id; return <li key={model.id} className="calm-line"><span>{model.label}{used && <small>{say("figure.inUse")}</small>}</span>
        <Button icon={draft === model.id ? "tick" : "person"} word={say(current === model.id ? "figure.now" : "figure.choose")} stopped={draft === model.id} onPress={() => onChoose(model.id)} />
        <Button icon="trash" word={say("furnish.delete")} stopped={used} onPress={() => onRemove(model)} /></li>; })}</ul>}
      <input ref={file} className="k-heard-only" type="file" tabIndex={-1} accept=".glb,model/gltf-binary" aria-label={say("figure.add")} onChange={onAdd} />
      <Button icon="plus" word={say("figure.add")} busy={adding} onPress={() => file.current?.click()} />
    </section>
    <section className="calm-part"><h3>{say("figure.pet")}</h3>
      <div className="figure-pets" role="group" aria-label={say("figure.pet")}>
        <button type="button" className={`k-row${pet ? "" : " is-chosen"}`} aria-pressed={!pet} onClick={() => onPet("")}><Icon name="close" /><span>{say("figure.noPet")}</span></button>
        {KENNEY_PET_IDS.map((id) => <button type="button" key={id} className={`k-row${pet === id ? " is-chosen" : ""}`} aria-pressed={pet === id} onClick={() => onPet(id)}><img src={boxModelThumbnailUrl(id) ?? ""} alt="" loading="lazy" /><span>{petLabel(id)}</span></button>)}
      </div>
    </section>
  </CalmDialog>;
}
