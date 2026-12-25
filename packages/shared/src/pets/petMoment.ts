import { PET_CLIPS, type PetClipId } from "./petClips.js";

/** What a pet does. `stride` is the place in its step, 0..1; everything but walking and running follows the clock. */
export type PetActivity = { clip: PetClipId; stride: number };

/** Place in the clip, 0..1. @param shift differs per pet, so that they do not breathe in step */
export function petClipAt({ clip, stride }: PetActivity, seconds: number, shift = 0): number {
  return (clip === "walk" || clip === "run" ? stride : seconds / PET_CLIPS[clip].lengthS + shift) % 1;
}
/** Number of the small picture that shows a place in a clip. */
export const petFrame = (clip: PetClipId, at: number): number => Math.floor(at * PET_CLIPS[clip].frames) % PET_CLIPS[clip].frames;
