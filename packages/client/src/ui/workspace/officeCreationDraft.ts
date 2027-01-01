import { TEN_TEAM_COUNT, TEN_TEAM_PEOPLE, type RoomLayout } from "@gammyverse/shared";
import { newOfficeMap, type NewOfficeInputs } from "./newOfficeMap";
export type OfficeDraftInputs = Omit<NewOfficeInputs, "seed">;
export function tenTeamOfficeChoice() {
  return { kind: "village" as const, people: TEN_TEAM_COUNT * TEN_TEAM_PEOPLE, teams: TEN_TEAM_COUNT };
}
/** Names do not change geometry. Keep one generated layout while its names are edited. */
export class OfficeCreationDraft {
  private cached: { geometry: string; names: string; layout: RoomLayout } | undefined;
  constructor(readonly seed: number, private generate = newOfficeMap) {}
  private key(inputs: OfficeDraftInputs) { return JSON.stringify([inputs.kind, inputs.people, inputs.teamNames.length, inputs.language, [...(inputs.disabledActivityAssets ?? [])].sort()]); }
  private make(inputs: OfficeDraftInputs) {
    const layout = this.generate({ ...inputs, seed: this.seed });
    this.cached = { geometry: this.key(inputs), names: JSON.stringify(inputs.teamNames), layout };
    return layout;
  }
  preview(inputs: OfficeDraftInputs): RoomLayout {
    return this.cached?.geometry === this.key(inputs) ? this.cached.layout : this.make(inputs);
  }
  submit(inputs: OfficeDraftInputs): RoomLayout {
    return this.cached?.geometry === this.key(inputs) && this.cached.names === JSON.stringify(inputs.teamNames) ? this.cached.layout : this.make(inputs);
  }
}
