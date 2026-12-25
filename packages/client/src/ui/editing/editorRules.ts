import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import { takeDeskOwners } from "../officeMapUpdates";
import type { EditorRules } from "./editorSession";
import { joinMaps, joinProps, replayMap, sameContent, sameMap } from "./mapMerge";

type JoinRules<T> = Pick<EditorRules<T>, "join" | "replay" | "take" | "same">;

export const mapRules: JoinRules<RoomLayout> = {
  join: (base, mine, newest) => { const { layout, newestKept } = joinMaps(base, mine, newest); return { value: layout, newestKept }; },
  replay: replayMap, take: takeDeskOwners, same: sameMap,
};
export const furnitureRules: JoinRules<RoomLayoutProp[]> = {
  join: (base, mine, newest) => { const { props, newestKept } = joinProps(base, mine, newest); return { value: props, newestKept }; },
  replay: (sent, later, saved) => joinProps(sent, later, saved).props, take: (step) => step, same: sameContent,
};
