import {
  VehicleCollisionIndex,
  vehiclePoseOverrides,
  type RoomLayout,
  type WorldConfig,
} from "@gammyverse/shared";

type VehiclePlayer = {
  hasDetailedPosition?: boolean;
  vehiclePropId?: string;
  vehiclePropX?: number;
  vehiclePropZ?: number;
  vehiclePropRotation?: number;
};
/** Collision follows detailed live vehicle holders, including parked ones. Coarse markers cannot locate a vehicle. */
export class ManualCollision {
  private readonly index = new VehicleCollisionIndex();
  private layout: RoomLayout | null = null;
  private people: unknown;
  private revision = 0;
  private cached: WorldConfig | undefined;
  world(
    layout: RoomLayout,
    people: ReadonlyMap<string, VehiclePlayer>,
  ): WorldConfig {
    if (this.layout === layout && this.people === people && this.cached)
      return this.cached;
    if (this.layout !== layout) {
      this.layout = layout;
      this.revision++;
    }
    this.people = people;
    const detailed = Array.from(people.values())
      .filter(
        (person) =>
          person.hasDetailedPosition !== false &&
          person.vehiclePropId &&
          person.vehiclePropX !== undefined &&
          person.vehiclePropZ !== undefined &&
          person.vehiclePropRotation !== undefined,
      )
      .map((person) => ({
        vehiclePropId: person.vehiclePropId!,
        vehiclePropX: person.vehiclePropX!,
        vehiclePropZ: person.vehiclePropZ!,
        vehiclePropRotation: person.vehiclePropRotation!,
      }));
    this.cached = this.index.update(
      { version: 1, layout },
      layout,
      this.revision,
      vehiclePoseOverrides(detailed),
    );
    return this.cached;
  }
}
