import { generateCampusMap, type CampusMapGeneratorInputs, type GeneratedCampusMap } from "./campusMapGenerator.js";
import { appendCampusStarterProps } from "./campusFurnishingPlacement.js";
import { MAX_OFFICE_PROPS } from "./mapLimits.js";
import { showcaseOffset } from "./campusStudioVariety.js";
import { MIN_OFFICE_TEAM_PEOPLE } from "./village/villageMeasures.js";

export type CampusInteriorPreset = "furnished" | "empty";
const PROP_LIMIT_LABEL = "This campus exceeds the office prop limit. Choose fewer people or teams.";

/** New-office composition only. Existing saved offices and editor regeneration keep their own props. */
export function createCampusOfficeDraft(inputs: CampusMapGeneratorInputs, interiors: CampusInteriorPreset): GeneratedCampusMap {
  const generated = generateCampusMap({ ...inputs, completeTeamMeetings: inputs.peoplePerTeam >= MIN_OFFICE_TEAM_PEOPLE });
  if (generated.layout.props.length > MAX_OFFICE_PROPS) throw new Error(PROP_LIMIT_LABEL);
  if (interiors === "empty") {
    const restroomStarterPrefixes = generated.layout.zones
      .filter((zone) => zone.kind === "restroom")
      .map((zone) => `${zone.id}-starter-`);
    return {
      ...generated,
      layout: {
        ...generated.layout,
        props: generated.layout.props.filter((prop) => !restroomStarterPrefixes.some((prefix) => prop.id.startsWith(prefix))),
      },
    };
  }
  return { ...generated, layout: { ...generated.layout, props: appendCampusStarterProps(generated.layout, officeShowcaseOffset(inputs)) } };
}

/** Each new office starts the ship prop rotation somewhere else, so between them every ship prop gets used. */
function officeShowcaseOffset(inputs: CampusMapGeneratorInputs): number {
  return showcaseOffset(inputs.seed ?? Math.floor(Math.random() * 2 ** 31));
}
