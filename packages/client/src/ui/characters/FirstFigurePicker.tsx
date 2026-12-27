import { useId, useState } from "react";
import type { KenneyCharacterId } from "@gammyverse/shared";
import { characterLabel } from "../../assets/characterNames";
import { figureThumbnail } from "../../world/map2d/figureThumbnail";
import { Icon } from "../kit";
import { useWords } from "../words/useWords";
import { characterGroups } from "./characterGroups";
import { figureName, figureNameParts } from "./figureNames";

interface Props { value: string | null; current: string | null; busy: boolean; onChoose(id: KenneyCharacterId): void }

/** The first selection has one group filter and native radios with full-sized press targets. */
export function FirstFigurePicker({ value, current, busy, onChoose }: Props) {
  const say = useWords(), name = useId(), filterId = useId(), [filter, setFilter] = useState("");
  const groups = characterGroups(current), visible = groups.filter((group) => !filter || group.label === filter);
  return <section className="first-figure-picker">
    <div className="first-figure-filter"><label htmlFor={filterId}>{say("figure.groups")}</label><select id={filterId} value={filter} disabled={busy} onChange={(event) => setFilter(event.target.value)}>
      <option value="">{say("figure.allGroups")}</option>{groups.map((group) => <option key={group.label} value={group.label}>{figureName(group.label)}</option>)}
    </select></div>
    <div className="first-figure-options" key={filter} role="radiogroup" aria-label={say("figure.choose")} aria-busy={busy || undefined}>
      {visible.map((group) => <section className="first-figure-group" key={group.label} aria-label={figureName(group.label)}>
        <h2>{figureName(group.label)}</h2><div className="first-figure-tiles">{group.ids.map((id, index) => {
          const label = figureName(characterLabel(id, index)), parts = figureNameParts(label), preview = figureThumbnail(id);
          return <label className={`first-figure-tile${value === id ? " is-chosen" : ""}`} key={id}>
            <input type="radio" name={name} value={id} checked={value === id} disabled={busy} aria-label={label} onChange={() => onChoose(id)} />
            {preview ? <img src={preview} alt="" loading="lazy" /> : <Icon name="person" size="l" />}
            <span className="first-figure-name">{parts.name}</span>
            {value === id && <span className="first-figure-tick" aria-hidden="true"><Icon name="tick" /></span>}
            {current === id && <small>{say("figure.now")}</small>}
          </label>;
        })}</div>
      </section>)}
    </div>
  </section>;
}
