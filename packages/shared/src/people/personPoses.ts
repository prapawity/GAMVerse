import type { PoseClip } from "./poses/clip.js";
import { DOINGS } from "./poses/doings.js";
import { EVERYDAY } from "./poses/everyday.js";
import { FEELINGS } from "./poses/feelings.js";
import { GREETINGS } from "./poses/greetings.js";

export type { PoseClip } from "./poses/clip.js";
export { SEAT_DROP } from "./poses/everyday.js";

export const POSE_CLIPS = [...EVERYDAY, ...GREETINGS, ...FEELINGS, ...DOINGS] as const satisfies readonly PoseClip[];
export type PoseClipId = (typeof POSE_CLIPS)[number]["id"];

const BY_ID: ReadonlyMap<string, PoseClip> = new Map(POSE_CLIPS.map((one) => [one.id, one]));
export const poseClip = (id: string): PoseClip | undefined => BY_ID.get(id);
