const RAD_PER_DEG = Math.PI / 180;

export const degToRad = (degrees: number): number => degrees * RAD_PER_DEG;
export const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
