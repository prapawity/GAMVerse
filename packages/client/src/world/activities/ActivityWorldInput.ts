import * as THREE from "three";
import type { ActivityInteractionRef, ActivityCommandRef } from "./activityInteraction";
import { shiftChessSquare } from "./activityPicking";
import type { ActivityWorld } from "./ActivityWorld";

/** Owns physical board selection. The scene reports legal moves through server snapshots. */
export class ActivityWorldInput {
  private pointer: number | null = null;
  private cursor = "e2";
  private readonly pointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || !this.active()) return;
    const bounds = this.canvas.getBoundingClientRect();
    const square = this.world.pickSquare(
      this.camera,
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
      this.interaction!.current.propId,
    );
    if (!square) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.pointer = event.pointerId;
    this.choose(square);
    this.canvas.focus();
  };
  private readonly pointerUp = (event: PointerEvent) => {
    if (this.pointer !== event.pointerId) return;
    this.pointer = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  private readonly keyDown = (event: KeyboardEvent) => {
    if (!this.active() || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target !== this.canvas && target !== document.body) return;
    if (
      [...document.querySelectorAll<HTMLElement>("[aria-modal='true'],dialog[open]")].some(
        (dialog) => dialog.getClientRects().length > 0,
      )
    )
      return;
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input,textarea,select,button")))
      return;
    const direction: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (direction[event.code]) {
      const [dx, dz] = direction[event.code]!;
      this.cursor = shiftChessSquare(this.cursor, dx, dz);
      this.world.chessCursor = this.cursor;
    } else if (event.code === "Enter") this.choose(this.cursor);
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: THREE.Camera,
    private readonly world: ActivityWorld,
    private readonly interaction: ActivityInteractionRef | undefined,
    private readonly commands: ActivityCommandRef | undefined,
    private readonly enabled: () => boolean,
  ) {
    canvas.addEventListener("pointerdown", this.pointerDown, true);
    canvas.addEventListener("pointerup", this.pointerUp, true);
    window.addEventListener("keydown", this.keyDown, true);
  }
  private active() {
    return this.enabled() && Boolean(this.interaction?.current.propId);
  }
  private choose(square: string) {
    const input = this.interaction!.current,
      from = input.square;
    this.cursor = square;
    if (from && this.world.legalDestination(input.propId, from, square)) {
      this.commands?.current?.({ propId: input.propId, action: "move", from, to: square, promotion: input.promotion });
      input.square = null;
    } else input.square = from === square ? null : square;
  }
  dispose() {
    this.canvas.removeEventListener("pointerdown", this.pointerDown, true);
    this.canvas.removeEventListener("pointerup", this.pointerUp, true);
    window.removeEventListener("keydown", this.keyDown, true);
  }
}
