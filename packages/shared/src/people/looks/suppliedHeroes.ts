import type { CastGroup } from "./castMember.js";
import { SUPPLIED_ROSTER } from "./suppliedRoster.js";
import { SUPPLIED_EAST } from "./suppliedEast.js";
import { SUPPLIED_WEST } from "./suppliedWest.js";
import { SUPPLIED_PIRATES } from "./suppliedPirates.js";

const looks = [...SUPPLIED_EAST, ...SUPPLIED_WEST, SUPPLIED_PIRATES];
export const SUPPLIED_GUILDS: readonly (readonly [string, CastGroup])[] = SUPPLIED_ROSTER.map(([series, rows], group) => [
  series,
  Object.fromEntries(rows.map(([id, name], index) => {
    const design = looks[group]?.[index];
    if (!design) throw new Error("Missing character design for " + id);
    return [id, { name, look: { ...design, portraitId: id } }];
  })),
]);
export const SUPPLIED_HEROES: CastGroup = Object.assign({}, ...SUPPLIED_GUILDS.map(([, members]) => members));
export const SUPPLIED_ACTIONS: Readonly<Record<string, string>> = Object.fromEntries(
  SUPPLIED_ROSTER.flatMap(([, rows]) => rows.map(([id, , move]) => [id, move])),
);
