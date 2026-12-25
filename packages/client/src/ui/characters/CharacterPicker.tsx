import type { KenneyCharacterId } from "@gammyverse/shared";
import { characterLabel } from "../../assets/characterAssets";
import { boxModelThumbnailUrl } from "../../world/map2d/boxModelThumbnail";
import { useWords } from "../words/useWords";
import { characterGroups } from "./characterGroups";
import { figureName } from "./figureNames";

type Props = { value: string | null; currentCharacterId: string | null; onChange(id: KenneyCharacterId): void };
export function CharacterPicker({ value, currentCharacterId, onChange }: Props) {
  const say = useWords();
  return <div className="character-picker-groups" role="radiogroup" aria-label={say("figure.choose")}>
    {characterGroups(currentCharacterId).map(group => <section className="character-series" key={group.label} aria-label={figureName(group.label)}>
      <h3>{figureName(group.label)}</h3>
      <div className="character-picker">{group.ids.map((id, index) => {
        const preview = boxModelThumbnailUrl(id);
        return <button type="button" className={`character-option${value === id ? " selected" : ""}`} key={id} role="radio" aria-checked={value === id} onClick={() => onChange(id)}>
          {preview ? <img src={preview} alt="" loading="lazy" /> : <span className={`character-option-avatar-placeholder tone-${index % 6}`} aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="19" r="12" /><path d="M13 58c1-14 8-23 19-23s18 9 19 23H13Z" /></svg></span>}
          <span>{figureName(characterLabel(id, index))}</span>
          {currentCharacterId === id && <small className="character-current-badge">{say("figure.now")}</small>}
        </button>;
      })}</div>
    </section>)}
  </div>;
}
