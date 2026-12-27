import { isLinkToken } from "@gammyverse/shared";
import { getMeetingRouteOfficeId } from "../meetings/meetingRoute";
import { GOOGLE_SIGNUP_ROUTE } from "../auth/googleSignupRoute";
import { SETTINGS_RETURN_PATH } from "../auth/settingsReturn";
import { entryLinkOf } from "./officeEntryLink";

const OFFICE_ROUTE = /^\/office\/[0-9a-f-]{36}\/?$/i;
export const LOBBY_ROUTE = "/lobby";
export const CHARACTER_ROUTE = "/character";

/** Preserve invite, office and meeting addresses until the character has been saved. */
export function characterPage(path: string, hasCharacter: boolean, maintainerPortal: boolean) {
  return {
    show: path === CHARACTER_ROUTE || (!hasCharacter && !maintainerPortal),
    openFromHome: path === "/" && !hasCharacter,
  };
}

export const FORGOT_ROUTE = "/forgot";
const MAINTAINER_ROUTE = /^\/maintainer(?:\/(?:offices|platform|diagnostics))?\/?$/i;

/** The secret of a link for a new password. Null when the address is none, or not complete. */
export function resetTokenOf(path: string): string | null {
  const token = path.match(/^\/reset\/([^/]+)\/?$/)?.[1];
  return isLinkToken(token) ? token : null;
}

/** Keep valid direct-entry links and send unknown app paths back to the landing page. */
export function isKnownAppRoute(path: string): boolean {
  const normalized = path.replace(/\/+$/, "") || "/";
  return normalized === "/" || normalized === LOBBY_ROUTE || normalized === CHARACTER_ROUTE || normalized === GOOGLE_SIGNUP_ROUTE || normalized === SETTINGS_RETURN_PATH || normalized === FORGOT_ROUTE || OFFICE_ROUTE.test(normalized) ||
    getMeetingRouteOfficeId(normalized) !== null ||
    entryLinkOf(normalized) !== null || resetTokenOf(normalized) !== null || MAINTAINER_ROUTE.test(normalized);
}
