import { useId, useRef, useState, type ChangeEvent } from "react";
import { CHARACTER_MODEL_MAX_COUNT, CHARACTER_MODEL_MAX_MIB } from "@gammyverse/shared";
import { Button, Icon } from "../kit";
import { useWords } from "../words/useWords";
import type { FigureId } from "./figureDetails";

export type PersonalAvatarModel = { id: `custom-${string}`; label: string; modelUrl: string };
export interface PersonalUploads {
  own: readonly PersonalAvatarModel[];
  ownBusy: boolean;
  ownError: string | null;
  adding: boolean;
  onAdd(event: ChangeEvent<HTMLInputElement>): void;
  onRemove(model: PersonalAvatarModel): void;
  onRetry(): void;
}

/** Uploaded figures are available in both the entry page and the in-office dialog. */
export function PersonalUploadsPanel({ uploads, chosen, current, busy, onChoose }: { uploads: PersonalUploads; chosen: FigureId | null; current: FigureId | null; busy: boolean; onChoose(id: FigureId): void }) {
  const say = useWords(), file = useRef<HTMLInputElement>(null), heading = useId();
  const [removing, setRemoving] = useState<PersonalAvatarModel | null>(null);
  const pending = busy || uploads.adding || uploads.ownBusy;
  return <section className="personal-uploads" aria-labelledby={heading}>
    <h2 id={heading}>{say("figure.own")}</h2>
    <p>{say("figure.ownHelp", { size: CHARACTER_MODEL_MAX_MIB })}</p>
    <input ref={file} className="k-heard-only" type="file" tabIndex={-1} accept=".glb,model/gltf-binary" aria-label={say("figure.add")} disabled={pending} onChange={uploads.onAdd} />
    <Button icon="plus" word={say("figure.add")} busy={uploads.adding} stopped={busy || uploads.ownBusy} why={uploads.own.length >= CHARACTER_MODEL_MAX_COUNT ? say("figure.limit") : undefined} onPress={() => file.current?.click()} />
    {uploads.ownBusy && <p role="status">{say("figure.loading")}</p>}
    {uploads.adding && <p role="status">{say("figure.uploading")}</p>}
    {uploads.ownError && <div className="personal-uploads-error"><p className="k-problem" role="alert"><Icon name="warn" />{uploads.ownError}</p><Button word={say("figure.retry3d")} stopped={pending} onPress={uploads.onRetry} /></div>}
    {uploads.own.length > 0 && <ul className="personal-uploads-list">{uploads.own.map((model) => {
      const selected = chosen === model.id, used = current === model.id;
      return <li key={model.id} className={`personal-uploads-row${selected ? " is-chosen" : ""}`}>
        <span className="personal-uploads-name">{model.label}{used && <small>{say("figure.now")}</small>}{selected && <small><Icon name="tick" />{say("figure.selected")}</small>}</span>
        <div className="personal-uploads-actions"><Button icon={selected ? "tick" : "person"} word={say(selected ? "figure.selected" : "figure.choose")} label={`${say(selected ? "figure.selected" : "figure.choose")} ${model.label}`} stopped={pending || selected} onPress={() => { setRemoving(null); onChoose(model.id); }} />
          <Button kind="danger" icon="trash" word={say("furnish.delete")} label={`${say("furnish.delete")} ${model.label}`} stopped={pending || used || selected} onPress={() => setRemoving(model)} /></div>
      </li>;
    })}</ul>}
    {removing && <div className="personal-uploads-confirm" role="group" aria-label={say("figure.deleteQuestion", { name: removing.label })}><p>{say("figure.deleteQuestion", { name: removing.label })}</p>
      <div className="personal-uploads-actions"><Button word={say("cancel")} stopped={pending} onPress={() => setRemoving(null)} /><Button kind="danger" icon="trash" word={say("furnish.delete")} stopped={pending || removing.id === chosen || removing.id === current} onPress={() => { uploads.onRemove(removing); setRemoving(null); }} /></div>
    </div>}
  </section>;
}
