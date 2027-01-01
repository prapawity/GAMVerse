import type { ActivityCommand } from "@gammyverse/shared";

export type ActivityInteraction = { propId: string; square: string | null; promotion: "q" | "r" | "b" | "n" };
export type ActivityInteractionRef = { current: ActivityInteraction };
export type ActivityCommandRef = { current: ((command: ActivityCommand) => void) | null };
