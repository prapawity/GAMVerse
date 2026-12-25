import { normalizeAccountUsername, suggestUsername } from "@gammyverse/shared";

/** `own` is set as soon as the person writes the sign-in name; from then on nothing changes it by itself. */
export type NameEntry = { displayName: string; username: string; own: boolean };
export const NO_NAMES: NameEntry = { displayName: "", username: "", own: false };

export const withDisplayName = (entry: NameEntry, displayName: string): NameEntry => ({ ...entry, displayName, username: entry.own ? entry.username : suggestUsername(displayName) ?? "" });
export const withUsername = (entry: NameEntry, username: string): NameEntry => ({ ...entry, username, own: username !== "" });
/** Checked while typing. Whether the name is free is only said after registering, because the answer tells who has an account. */
export const usernameLooksWrong = ({ username }: NameEntry) => username !== "" && normalizeAccountUsername(username) === null;
