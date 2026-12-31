import { roomZoneEntranceIssues, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { Button, Icon } from "../kit";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { EDITOR_WORDS } from "./editorWords";
import { MapConflictNotice, SaveMessage } from "./EditorQuestions";
import { NewRoomForm } from "./NewRoomForm";
import { OutsideThings } from "./OutsideThings";
import { moveDoorsToClearSide, removeRoom, type RoomPlan } from "./roomDraft";
import type { Editor } from "./useEditor";

/** What the next press on the map does. */
export type MapTool = "drawRoom" | "outside" | "entrance";
interface MapEditingProps {
  readonly editor: Editor<RoomLayout>; readonly layout: RoomLayout; readonly map: { readonly width: number; readonly depth: number };
  readonly tool: MapTool | null; readonly plan: RoomPlan | null; readonly roomId: string | null; readonly inHand: string | null; readonly thingId: string | null; readonly problem: string | null;
  onTool(tool: MapTool | null): void; onPlan(plan: RoomPlan | null): void; onRoom(id: string | null): void; onTake(asset: RoomLayoutProp["asset"] | null): void; onThing(id: string | null): void; onDeleteThing(id: string): void;
  onProblem(problem: string | null): void; onLeave(): void;
}

/** The tools for the map: a bar above it and, beside it, what belongs to the chosen tool or room. */
export function MapEditing({ editor, layout, map, tool, plan, roomId, inHand, thingId, problem, onTool, onPlan, onRoom, onTake, onThing, onDeleteThing, onProblem, onLeave }: MapEditingProps) {
  const say = useWords(), press = (next: MapTool) => () => { onProblem(null); onPlan(null); onTake(null); onThing(null); onRoom(null); onTool(tool === next ? null : next); };
  const room = plan ? null : layout.zones.find((zone) => zone.id === roomId) ?? null;
  const messageShown = Boolean(editor.problem || problem || editor.dirty || (editor.note && (!tool || editor.note !== EDITOR_WORDS.switchedTo3d)) || tool === "drawRoom" || tool === "entrance");
  const saveLabel = editor.saving ? EDITOR_WORDS.saving : EDITOR_WORDS.save.map;
  return <div className="editor-map">
    <div className="k-card editor-bar" role="toolbar" aria-label={say("editor.mapTitle")}>
      <strong>{say("editor.mapTitle")}<small>{say("editor.mapSize", { width: map.width, depth: map.depth })}</small></strong>
      <div className="editor-bar-tools">
        <Button icon="plus" word={say("editor.newRoom")} label={say("editor.newRoom")} stopped={editor.saving} opens={tool === "drawRoom" || plan !== null} onPress={press("drawRoom")} />
        <Button icon="plant" word={say("editor.parts")} label={say("editor.parts")} stopped={editor.saving} opens={tool === "outside"} onPress={press("outside")} />
        <Button icon="pin" word={say("editor.entrance")} label={say("editor.entrance")} stopped={editor.saving} opens={tool === "entrance"} onPress={press("entrance")} />
      </div>
      <span className="editor-bar-end">
        <IconButton icon="undo" word={EDITOR_WORDS.undo} stopped={!editor.canUndo || editor.saving} onPress={editor.undo} />
        <IconButton icon="redo" word={EDITOR_WORDS.redo} stopped={!editor.canRedo || editor.saving} onPress={editor.redo} />
        <Button icon="save" kind="main" word={saveLabel} label={saveLabel} after={<span className="editor-save-short" aria-hidden="true">{editor.saving ? EDITOR_WORDS.saving : say("editor.saveShort")}</span>} words={[EDITOR_WORDS.saving, EDITOR_WORDS.save.map]} busy={editor.saving} stopped={!editor.dirty || editor.conflict !== null} onPress={() => void editor.save()} />
        <IconButton icon="close" word={say("editor.finish")} onPress={onLeave} />
      </span>
      {!editor.conflict && messageShown && <SaveMessage editor={editor} extra={problem} hint={tool === "drawRoom" ? say("editor.drawRoom") : tool === "entrance" ? say("editor.pressEntrance") : null} />}
      <MapConflictNotice editor={editor} />
    </div>
    {tool === "outside" && <OutsideThings props={layout.props} inHand={inHand} pickedId={thingId} onTake={onTake} onPick={onThing} onDelete={onDeleteThing} onClose={press("outside")} />}
    {plan && <NewRoomForm layout={layout} map={map} plan={plan} onPlan={onPlan} onClose={() => onPlan(null)} onBuild={(next, id) => { onProblem(null); editor.change(next); onPlan(null); onRoom(id); }} />}
    {room && tool !== "outside" && <ChosenRoom room={room} layout={layout} onClose={() => onRoom(null)}
      onMoveDoor={() => { const moved = moveDoorsToClearSide(layout, room.id); onProblem(moved ? null : say("room.noClearSide")); if (moved) editor.change(moved); }}
      onDelete={() => { onProblem(null); editor.change((current) => removeRoom(current, room.id)); onRoom(null); }} />}
  </div>;
}

function ChosenRoom({ room, layout, onMoveDoor, onDelete, onClose }: { room: RoomLayout["zones"][number]; layout: RoomLayout; onMoveDoor(): void; onDelete(): void; onClose(): void }) {
  const say = useWords(), blocked = roomZoneEntranceIssues(layout, new Set([room.id])).length > 0, ownDoor = layout.doors.some((door) => door.id.startsWith(`${room.id}-entrance-`));
  const name = room.kind !== "private" ? room.name : room.ownerUsername ? say("room.deskOf", { name: room.ownerUsername }) : say("room.deskFree");
  return <section className="k-card editor-side" aria-labelledby="chosen-room-title">
    <header><h2 id="chosen-room-title">{name}<small>{say(`room.kind.${room.kind}`)} · {say("editor.mapSize", { width: room.width, depth: room.depth })}</small></h2><IconButton icon="close" word={say("close")} onPress={onClose} /></header>
    <footer>
      {blocked && <p className="k-problem" role="alert"><Icon name="warn" /><span>{say("room.blocked")}</span>{ownDoor && <Button icon="turn" word={say("editor.moveDoor")} onPress={onMoveDoor} />}</p>}
      <Button wide kind="danger" icon="trash" word={say("room.delete")} onPress={onDelete} />
    </footer>
  </section>;
}
