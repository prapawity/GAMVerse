import { isOfficeId, OFFICE_MAX_PEOPLE } from "@gammyverse/shared/officeProtocol";

/** Parse once at startup. Only an explicit 'all' enables every office. A typo disables the entire trial. */
export function officeProtocolPreference(value: string | undefined, seats = OFFICE_MAX_PEOPLE) {
  const ids = (value ?? "").split(",").map(id => id.trim());
  const offices = new Set(ids);
  const all = ids.length === 1 && ids[0] === "all";
  const valid = ids.every(isOfficeId);
  return (id: string) => seats <= OFFICE_MAX_PEOPLE && isOfficeId(id) && (all || (valid && offices.has(id)));
}
