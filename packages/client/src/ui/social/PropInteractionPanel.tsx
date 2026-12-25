import { useState } from "react";
import { canonicalEmbedUrl, isValidPropInteraction, type PropInteraction, type RoomLayoutProp } from "@gammyverse/shared";
import { Button, Choice, Icon, TextField } from "../kit";
import { CalmDialog } from "../workspace/CalmDialog";
import { useWords } from "../words/useWords";

const KINDS = ["none", "note", "link", "embed"] as const, NOTE_ROWS = 3;

/** What people find on a thing: a note, a link or a board. Only what is complete goes into the room. */
export function PropInteractionEditor({ prop, onChange }: { prop: RoomLayoutProp; onChange(interaction: PropInteraction | undefined): void }) {
  const say = useWords(), [draft, setDraft] = useState(prop.interaction);
  const write = (next: PropInteraction | undefined) => { setDraft(next); if (!next || isValidPropInteraction(next)) onChange(next); };
  const choose = (kind: (typeof KINDS)[number]) => write(kind === "none" ? undefined : { kind, title: draft?.title ?? "", ...(kind === "note" ? { text: "" } : { url: draft?.url ?? "" }) });
  return <div className="editor-note">
    <Choice nameShown look="short" name={say("note.kind")} value={draft?.kind ?? "none"} answers={KINDS.map((value) => ({ value, word: say(`note.${value}`) }))} onChoose={choose} />
    {draft && <>
      <TextField label={say("note.title")} value={draft.title} onChange={(title) => write({ ...draft, title })} />
      {draft.kind === "note" ? <TextField label={say("note.text")} rows={NOTE_ROWS} value={draft.text ?? ""} onChange={(text) => write({ ...draft, text })} />
        : <TextField label={say("note.address")} type="url" value={draft.url ?? ""} onChange={(url) => write({ ...draft, url })} />}
      {!isValidPropInteraction(draft) && <p role="status"><Icon name="info" /> {say("note.incomplete")}</p>}
    </>}
  </div>;
}

/** What stands on the thing that somebody pressed on the map. A page of somebody else is shown only when its address is on the list of known ones. */
export function PropInteractionModal({ interaction, onClose }: { interaction: PropInteraction; onClose(): void }) {
  const say = useWords(), canonical = interaction.kind === "embed" && interaction.url ? canonicalEmbedUrl(interaction.url) : null, site = interaction.url ? new URL(interaction.url).hostname : null;
  return <CalmDialog title={interaction.title} width={canonical ? "wide" : "narrow"} onClose={onClose}>
    {interaction.kind === "note" && <p className="calm-notes">{interaction.text}</p>}
    {site && <p>{say("note.goesTo", { site })}</p>}
    {canonical && <iframe title={interaction.title} src={canonical} sandbox="allow-scripts allow-same-origin allow-popups allow-forms" />}
    {interaction.url && <Button wide kind="main" icon="link" word={say("note.open")} onPress={() => window.open(interaction.url, "_blank", "noopener,noreferrer")} />}
  </CalmDialog>;
}
