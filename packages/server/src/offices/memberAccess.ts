import { ACCESS_REVOKED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE } from "@gammyverse/shared";
import type { JoinQueries } from "./officeAdmission.js";
import { readReconnectAccess } from "./sessionSecurity.js";

export const SIGN_IN_ENDED_REASON = "This sign-in has ended.";
const ACCESS_ENDED_REASON = "Office access changed. Reopen the office.";
const MAP_EDITOR_ROLES: readonly (string | undefined)[] = ["owner", "admin", "maintainer"];

export const mayEditMap = (role: string | undefined) => MAP_EDITOR_ROLES.includes(role);

export interface MemberRoom {
  officeId: string;
  sessions(username: string): string[];
  token(sessionId: string): string | undefined;
  role(sessionId: string): string | undefined;
  setRole(sessionId: string, role: string): void;
  close(sessionId: string, code: number, reason: string): void;
}

/**
 * Reads the sign-in and the office role of a connected person again and applies what changed. The connection stays open
 * unless the sign-in or the membership is gone. A database error changes nothing and goes to the caller, who tries again.
 */
export async function recheckMember(room: MemberRoom, username: string, queries: JoinQueries) {
  const account = (token: string | undefined) => token ? queries.account(token) : Promise.resolve(null);
  for (const sessionId of room.sessions(username)) {
    const access = await readReconnectAccess(username, room.token(sessionId), room.officeId, { account, officeRole: queries.officeRole });
    if (access.error) throw access.error;
    if (!access.accountActive) room.close(sessionId, SIGN_IN_CHANGED_CLOSE_CODE, SIGN_IN_ENDED_REASON);
    else if (!access.officeRole) room.close(sessionId, ACCESS_REVOKED_CLOSE_CODE, ACCESS_ENDED_REASON);
    else if (access.officeRole !== room.role(sessionId)) room.setRole(sessionId, access.officeRole);
  }
}
