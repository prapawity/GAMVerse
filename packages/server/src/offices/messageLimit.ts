import { INPUT_HEARTBEAT_INTERVAL_MS, LINE_ANSWER_LIMIT_MS, LINE_ASK_INTERVAL_MS } from "@gammyverse/shared";

/** The browser waits this long before it calls a silent line dead. Whatever it said until then may arrive at once. */
const LONGEST_HELD_UP_MS = LINE_ASK_INTERVAL_MS + LINE_ANSWER_LIMIT_MS;
/** Pressed keys, questions for a sign of life, chat and other clicks in the same time. */
const OTHER_MESSAGES_COUNT = 50;
/** Colyseus ends a line that brings more messages than this in one second. 9.5 s of walking at 20 words a second, and the others: 240. */
export const OFFICE_MAX_MESSAGES_PER_SECOND_COUNT = Math.ceil(LONGEST_HELD_UP_MS / INPUT_HEARTBEAT_INTERVAL_MS) + OTHER_MESSAGES_COUNT;
