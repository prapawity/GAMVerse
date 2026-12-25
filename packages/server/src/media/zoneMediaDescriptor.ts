export type ZoneEpochKey = {
  officeId: string;
  roomIncarnationId: string;
  zoneId: string;
  kind: "meeting" | "private";
};
export type ZoneMediaDescriptor = Readonly<ZoneEpochKey & {
  generation: number;
  epoch: string;
  roomName: string;
  available: boolean;
  state: "ready" | "rotating" | "unavailable";
}>;
const EPOCH_HEX_PATTERN = /^[a-f0-9]{24}$/;
/** The office is part of the name, so that a process without the open office knows whose room it is (`voiceRemoval.ts`). */
export const zoneRoomName = (officeId: string, epoch: string) => `office-${officeId}-zone-${epoch}`;
export function zoneEpochKey(key: ZoneEpochKey) {
  return JSON.stringify([key.officeId, key.roomIncarnationId, key.zoneId, key.kind]);
}
export function zoneMediaReady(descriptor: ZoneMediaDescriptor) {
  return descriptor.available && descriptor.state === "ready" && Number.isSafeInteger(descriptor.generation) && descriptor.generation >= 0
    && EPOCH_HEX_PATTERN.test(descriptor.epoch) && descriptor.roomName === zoneRoomName(descriptor.officeId, descriptor.epoch);
}
