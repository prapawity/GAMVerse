import { GAMES } from "./table/games";
import { ACTIVITIES } from "./table/activities";
import { DIAGNOSTICS } from "./table/diagnostics";
import { MAINTAINER } from "./table/maintainer";
import { VILLAGE } from "./table/village";
/**
 * Every text of the screens, Thai and English. One part per area, so that people who work on different screens do not meet in one file.
 * Rules: say what will happen, the verb first, in everyday words; one word for one thing; people are data and never stand here.
 */
import { ACCOUNT } from "./table/account";
import { CHAT } from "./table/chat";
import { CHECK } from "./table/check";
import { DOORS } from "./table/doors";
import { EDITING } from "./table/editing";
import { WINDOWS } from "./table/windows";
import { ENTRY } from "./table/entry";
import { FRAME } from "./table/frame";
import { FURNISH } from "./table/furnish";
import { LOBBY } from "./table/lobby";
import { NEWS } from "./table/news";
import { OFFICE } from "./table/office";
import { PEOPLE } from "./table/people";
import { ROOMS } from "./table/rooms";
import { SETTINGS } from "./table/settings";
import { SHARE_LINE } from "./table/shareLine";
import { SOUND } from "./table/sound";
import { STATUS } from "./table/status";
import { STATES } from "./table/states";
import { STEPS } from "./table/steps";
import { TALK } from "./table/talk";
import { VOICE_LINE } from "./table/voiceLine";

export const WORD_PARTS = [GAMES, ACTIVITIES, STATUS, DIAGNOSTICS, MAINTAINER, VILLAGE, FRAME, STATES, TALK, PEOPLE, CHAT, ROOMS, SETTINGS, FURNISH, OFFICE, ENTRY, STEPS, NEWS, EDITING, WINDOWS, DOORS, ACCOUNT, LOBBY, VOICE_LINE, SHARE_LINE, SOUND, CHECK] as const;
export const WORDS = { ...GAMES, ...ACTIVITIES, ...STATUS, ...DIAGNOSTICS, ...MAINTAINER, ...VILLAGE, ...FRAME, ...STATES, ...TALK, ...PEOPLE, ...CHAT, ...ROOMS, ...SETTINGS, ...FURNISH, ...OFFICE, ...ENTRY, ...STEPS, ...NEWS, ...EDITING, ...WINDOWS, ...DOORS, ...ACCOUNT, ...LOBBY, ...VOICE_LINE, ...SHARE_LINE, ...SOUND, ...CHECK };
