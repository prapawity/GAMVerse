import type { AvatarBox } from "./heroAvatars";

// Small layered details are shared by the rigged model, picker and 2D snapshots.
const details: Record<string, AvatarBox[]> = {
  "character-hero-kaze": [
    [-0.13, 1.35, 0.12, 0.10, 0.11, 0.12, "#f8d650", "body"], [0.01, 1.35, 0.15, 0.10, 0.09, 0.10, "#f8d650", "body"],
    [-0.12, 1.16, 0.168, 0.065, 0.012, 0.012, "#966650", "body"], [-0.12, 1.13, 0.168, 0.065, 0.012, 0.012, "#966650", "body"],
    [0.12, 1.16, 0.168, 0.065, 0.012, 0.012, "#966650", "body"], [0.12, 1.13, 0.168, 0.065, 0.012, 0.012, "#966650", "body"],
    [0, 0.84, 0.128, 0.43, 0.10, 0.02, "#24304f", "body"], [0, 0.67, 0.13, 0.018, 0.26, 0.02, "#f5d498", "body"],
  ],
  "character-hero-rocco": [
    [-0.13, 1.32, 0.12, 0.09, 0.08, 0.10, "#1d1d24", "body"], [0.12, 1.32, 0.12, 0.09, 0.08, 0.10, "#1d1d24", "body"],
    [0, 0.68, 0.13, 0.03, 0.31, 0.02, "#f1c9a5", "body"], [0, 0.64, 0.13, 0.43, 0.05, 0.02, "#e6bc52", "body"],
    [-0.11, 0.25, 0.09, 0.15, 0.06, 0.02, "#e5e5da", "legL"], [0.11, 0.25, 0.09, 0.15, 0.06, 0.02, "#e5e5da", "legR"],
  ],
  "character-hero-ren": [
    [-0.13, 1.35, 0.13, 0.11, 0.14, 0.10, "#f09236", "body"], [0.02, 1.32, 0.16, 0.09, 0.13, 0.07, "#e8742a", "body"], [0.14, 1.36, 0.12, 0.08, 0.12, 0.10, "#ff9f40", "body"],
    [0, 0.64, 0.13, 0.43, 0.07, 0.03, "#e9e5df", "body"], [-0.08, 0.78, 0.14, 0.05, 0.26, 0.02, "#e9e5df", "body"],
    [0.29, 0.53, 0.48, 0.07, 0.14, 0.7, "#aebdca", "armR"], [0.29, 0.53, 0.76, 0.075, 0.16, 0.12, "#dce5ed", "armR"],
  ],
};
export const sampleHeroDetails = (id: string): readonly AvatarBox[] => details[id] ?? [];
export const isSamplePixelHero = (id: string): boolean => id in details;
