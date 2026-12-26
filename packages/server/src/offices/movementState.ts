import type { MovementInput, Position } from "@gammyverse/shared";
export type InputState = MovementInput & { sprint: boolean; receivedAt: number };
/** A way that is being walked: by Follow, or else for a journey. */
export type AutoRoute = { points: Position[]; index: number; stalledTicks: number; speedMps?: number; followTargetSessionId?: string };
