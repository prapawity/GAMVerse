import type { ArtModelDef } from "../artModelTypes.js";
import { BOARD_MODELS } from "./workBoards.js";
import { MACHINE_MODELS } from "./workMachines.js";
import { STORAGE_MODELS } from "./workStorage.js";
import { HALL_MODELS } from "./workHall.js";
import { CHAIR_MODELS } from "./workChairs.js";
import { COMPUTER_MODELS } from "./workComputers.js";
import { DIVIDER_MODELS } from "./workDividers.js";
import { DESK_MODELS } from "./workDesks.js";
import { MEETING_MODELS } from "./workMeeting.js";
import { TABLETOP_MODELS } from "./workTabletop.js";

// Desks, meeting furniture and office equipment. Each group has its own file; parts they share are in workParts.ts.

export const WORK_MODELS: readonly ArtModelDef[] = [...DESK_MODELS, ...MEETING_MODELS, ...BOARD_MODELS, ...CHAIR_MODELS,
  ...STORAGE_MODELS, ...HALL_MODELS,
  ...DIVIDER_MODELS, ...MACHINE_MODELS, ...COMPUTER_MODELS, ...TABLETOP_MODELS];
