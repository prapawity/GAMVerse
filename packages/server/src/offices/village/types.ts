import type { RoomLayout, RoomLayoutProp, VillageAction, VillageProblemCode, VillageVersions } from "@gammyverse/shared";

export type StoredVillageState = "original" | "village" | "restored";
export type VillageArchive = {
  id: string;
  kind: "original" | "village";
  rawConfig: unknown;
  rawProps: unknown;
  layout: RoomLayout;
  shelf: RoomLayoutProp[];
  desks: unknown[];
  createdBy: string;
  createdAt: string;
};
export type VillageSnapshot = {
  officeId: string;
  actor: string;
  state: StoredVillageState;
  versions: VillageVersions;
  layout: RoomLayout;
  shelf: RoomLayoutProp[];
  bookedRoomIds: string[];
  bookedCount: number;
  requiredSeats: Record<string, number>;
  opposite: VillageArchive | null;
  rawConfig: unknown;
  rawProps: unknown;
};
export type VillageDestination = { layout: RoomLayout; shelf: RoomLayoutProp[]; rawConfig?: unknown; rawProps?: unknown };
export type VillagePlan = (snapshot: VillageSnapshot) => VillageDestination | Promise<VillageDestination>;
export type ShelfPlan = (
  snapshot: VillageSnapshot,
) => { itemIndex: number; prop: RoomLayoutProp } | Promise<{ itemIndex: number; prop: RoomLayoutProp }>;
export class VillageProblem extends Error {
  constructor(
    readonly code: VillageProblemCode,
    message: string,
  ) {
    super(message);
  }
}
export type { VillageAction, VillageVersions };
