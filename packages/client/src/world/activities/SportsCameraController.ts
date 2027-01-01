import { kartCameraPose } from "./kartVisual";
import type { ActivitySnapshot, RoomLayoutProp } from "@gammyverse/shared";
import type { CameraFrame } from "../camera/cameraFrame";
import { sportsCameraPose } from "./sportsCamera";

/** Leaves the orbit state untouched, restoring its bearing once the sport view ends. */
export class SportsCamera {
  private priorYawRad: number | undefined;
  private firstPersonCourtId: string | undefined;
  /** Face into the court on entry, then leave the player's free look alone. */
  prepareFirstPerson(mode: CameraFrame["mode"], states: readonly ActivitySnapshot[], props: readonly RoomLayoutProp[], sessionId: string | null, yaw: { current: number }, editing = false) {
    const state = !editing && mode === "fpp" && sessionId ? states.find(state =>
      (state.kind === "tennis" || state.kind === "badminton" || state.kind === "basketball" || state.kind === "pingpong" || state.kind === "golf" || state.kind === "football") && state.players.some(player => player.sessionId === sessionId)) : undefined;
    const player = state?.players.find(player => player.sessionId === sessionId);
    const prop = state && props.find(prop => prop.id === state.propId);
    const courtId = player && prop ? `${prop.id}:${player.team ?? "golf"}` : undefined;
    if (courtId && courtId !== this.firstPersonCourtId) yaw.current = prop!.rotation + (player!.team === "orange" ? Math.PI : 0);
    this.firstPersonCourtId = courtId;
  }
  apply(frame: CameraFrame, states: readonly ActivitySnapshot[], props: readonly RoomLayoutProp[], sessionId: string | null, aspect: number,
    yaw: { current: number }, ground: (x: number, z: number) => number, offsetX = 0, offsetZ = 0, editing = false, nowMs = Date.now()) {
    const state = !editing && (frame.mode === "tpp" || frame.mode === "fpp") && sessionId ? states.find(state =>
      (state.kind === "kart" || frame.mode === "tpp" && (state.kind === "tennis" || state.kind === "badminton" || state.kind === "basketball" || state.kind === "pingpong" || state.kind === "golf" || state.kind === "football")) && state.players.some(player => player.sessionId === sessionId)) : undefined;
    const prop = state && props.find(prop => prop.id === state.propId);
    const input = state && prop ? {state,prop,sessionId:sessionId!,aspect,groundY:ground(prop.x,prop.z),offsetX,offsetZ} : undefined;
    const pose = input && (state?.kind === "kart" ? kartCameraPose({...input,firstPerson:frame.mode === "fpp",nowMs}) : sportsCameraPose(input));
    if (!pose) {
      if (frame.mode !== "fpp" && this.priorYawRad !== undefined) { yaw.current = this.priorYawRad; this.priorYawRad = undefined; }
      return false;
    }
    this.priorYawRad ??= yaw.current;
    yaw.current = pose.yawRad;
    frame.pose.position.set(pose.position.x, pose.position.y, pose.position.z);
    frame.pose.lookAt.set(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
    frame.focus.copy(frame.pose.lookAt);
    frame.pose.fov = pose.fov;
    frame.near = 0.05;
    frame.far = Math.max(frame.far, 200);
    return true;
  }
}
