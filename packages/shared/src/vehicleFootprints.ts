import { TRANSPORTERS, LEGACY_TRANSPORTERS } from "./transporters.js";

export const VEHICLE_MODEL_LENGTH_M = 2.2;

/** Model width of each transporter at the drive scale; collision uses it with VEHICLE_MODEL_LENGTH_M. */
export const VEHICLE_MODEL_WIDTH_M: Readonly<Record<string, number | undefined>> = Object.fromEntries([...TRANSPORTERS, ...LEGACY_TRANSPORTERS].map((t) => [t.id, t.widthM]));
