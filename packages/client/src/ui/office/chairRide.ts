import { canSitOnRollingChair } from "@gammyverse/shared";
import type { ChairRide } from "../frame/frameState";

export function chairRide(
  person: { rollingChair?: boolean; vehicleId?: string; sittingPropId?: string } | undefined,
  travelling: boolean,
  unavailable: string,
): ChairRide {
  if (person?.rollingChair) return { state: "riding" };
  if (!person || !canSitOnRollingChair(person, travelling)) return { state: "unavailable", why: unavailable };
  return { state: "off" };
}
