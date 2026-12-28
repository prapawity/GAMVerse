import type { GroundHeight, RoomLayout } from "@gammyverse/shared";
import type { Map2dGround } from "./map2dGround";
import type { SpriteOrder } from "./spritePixels";

/** Borrow the world's ground, height lookup and sprite orders. Never copy or clear its canvases. */
export type PictureBase = {
  ground: Map2dGround;
  heightAt?: GroundHeight;
  sprites: readonly SpriteOrder[];
  /** Includes the renderer's own incremental drawing on devices without workers. */
  foregroundPending?(): boolean;
};
export const pictureBases = new WeakMap<RoomLayout, PictureBase>();
