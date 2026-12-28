import {
  ACCESS_REVOKED_CLOSE_CODE, NO_PLACE_CLOSE_CODE, OFFICE_DELETED_CLOSE_CODE, SERVER_RESTART_CLOSE_CODE,
  SESSION_REPLACED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE,
} from "../officeConnection.js";

export const OFFICE_PROTOCOL_VERSION = 1;
export const OFFICE_SOCKET_PATH = "/office-socket";
export const OFFICE_PREFERENCE_PATH = "/media/office-protocol";
export const OFFICE_RETURN_EXPIRED_CLOSE_CODE = 4015;
export const OFFICE_RETURN_REFUSAL = 410;
export const OFFICE_CLOSE = {
  malformed: 1002, abnormal: 1006, tooLarge: 1009, consented: 4000, restart: SERVER_RESTART_CLOSE_CODE,
  error: 4002, deleted: OFFICE_DELETED_CLOSE_CODE, dead: 4010, replaced: SESSION_REPLACED_CLOSE_CODE,
  revoked: ACCESS_REVOKED_CLOSE_CODE, signInChanged: SIGN_IN_CHANGED_CLOSE_CODE, noPlace: NO_PLACE_CLOSE_CODE,
  expired: OFFICE_RETURN_EXPIRED_CLOSE_CODE,
} as const;

export const OFFICE_CLIENT_FRAME_BYTES = 4_096;
export const OFFICE_SERVER_FRAME_BYTES = 4 * 1024 * 1024; // includes older clients' complete office-map event
export const OFFICE_MAX_PEOPLE = 1024;
export const OFFICE_MAX_FIELD_BYTES = 4096;
export const OFFICE_MAX_ID_BYTES = 128;
export const OFFICE_MAX_JSON_DEPTH = 32;
export const OFFICE_CLIENT_MAX_ENTRIES = 256;
export const OFFICE_SERVER_MAX_ENTRIES = 250_000;
export const OFFICE_KIND = { json: 1, full: 2, patch: 3, input: 4 } as const;
