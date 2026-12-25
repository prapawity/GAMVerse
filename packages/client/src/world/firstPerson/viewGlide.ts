import { MathUtils, Vector3 } from "three";
import type { CameraPose } from "../camera/cameraPose";
import { VIEW_GLIDE_S } from "./comfort";

const LOOK_M = 1;
const soft = (t: number) => t * t * (3 - 2 * t);

/** The short glide from one view into the other. It never tips over, and never starts for people who asked for less motion. */
export class ViewGlide {
  private from: CameraPose | null = null;
  private elapsedS = 0;
  private readonly look = new Vector3();

  /** How much of the way is done, from 0 to 1; null when nothing glides. */
  get done(): number | null { return this.from && Math.min(1, this.elapsedS / VIEW_GLIDE_S); }

  start(from: CameraPose): void {
    this.from = { position: from.position.clone(), lookAt: from.lookAt.clone(), fov: from.fov };
    this.elapsedS = 0;
  }

  stop(): void { this.from = null; }

  /** The pose to show on the way to `target`, which may move meanwhile. */
  apply(target: CameraPose, deltaS: number): CameraPose {
    if (!this.from) return target;
    this.elapsedS += Math.max(0, deltaS);
    const share = this.elapsedS / VIEW_GLIDE_S;
    if (share >= 1) { this.from = null; return target; }
    const t = soft(share), position = this.from.position.clone().lerp(target.position, t);
    const turn = between(headingOf(this.from), headingOf(target), t);
    this.look.set(-Math.sin(turn.yaw) * Math.cos(turn.pitch), Math.sin(turn.pitch), -Math.cos(turn.yaw) * Math.cos(turn.pitch)).multiplyScalar(LOOK_M);
    return { position, lookAt: position.clone().add(this.look), fov: MathUtils.lerp(this.from.fov, target.fov, t) };
  }
}

function headingOf({ position, lookAt }: CameraPose): { yaw: number; pitch: number } {
  const x = lookAt.x - position.x, y = lookAt.y - position.y, z = lookAt.z - position.z;
  return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

function between(a: { yaw: number; pitch: number }, b: { yaw: number; pitch: number }, t: number) {
  const turn = MathUtils.euclideanModulo(b.yaw - a.yaw + Math.PI, Math.PI * 2) - Math.PI;
  return { yaw: a.yaw + turn * t, pitch: MathUtils.lerp(a.pitch, b.pitch, t) };
}
