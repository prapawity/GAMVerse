import { VehicleCollisionIndex as SharedVehicleCollisionIndex } from "@gammyverse/shared";
import { realtimeRuntimeMetrics } from "../infra/realtimeRuntimeMetrics.js";

/** Keep room diagnostics around the shared client/server collision builder. */
export class VehicleCollisionIndex extends SharedVehicleCollisionIndex {
  constructor() {
    super({
      onMapRebuild: () => {
        realtimeRuntimeMetrics.increment("mapParses");
        realtimeRuntimeMetrics.increment("vehicleWorldRebuilds");
      },
      onDynamicUpdate: () => realtimeRuntimeMetrics.increment("vehicleCollisionUpdates"),
    });
  }
}
