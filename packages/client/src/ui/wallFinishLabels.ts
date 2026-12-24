import { WALL_LOOKS, type RoomWallFinish } from "@gammyverse/shared";

/** Editor labels for wall finishes. */
export const WALL_FINISH_LABELS = Object.fromEntries(Object.entries(WALL_LOOKS).map(([finish, look]) => [finish, look.name.en])) as Record<RoomWallFinish, string>;
