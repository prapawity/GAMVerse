import { JUMP_DURATION_MS, weaponAction } from "@gammyverse/shared";
import { updateFootstepSound, updateVehicleEngineSound } from "../../audio/movementSounds";
import { advanceDeferredAvatarPosition, jumpHasExpired } from "../avatarMotion";
import { BlasterSound } from "../weapons/blasterSound";
import type { PlayerSnapshot, WorldProps } from "../worldProps";

const SHOTS_PER_FRAME = 12;

/** Effects for the flat map do not need meshes, mixers or a listener in a Three.js scene. */
export function officeMapSound(read: () => WorldProps) {
  const sound = new BlasterSound(() => !!read().inboundAudioMuted);
  window.addEventListener("pointerdown", sound.prime, { once: true, capture: true });
  window.addEventListener("keydown", sound.prime, { once: true });
  let previous: { x: number; z: number } | null = null;
  const silence = () => {
    previous = null;
    updateFootstepSound(false, false, 0);
    updateVehicleEngineSound(false, false);
  };
  return {
    frame(local: PlayerSnapshot | undefined, nowMs: number, deltaS: number) {
      const props = read();
      const jumps = props.jumpStartedAtRef?.current;
      if (jumps)
        for (const [id, at] of jumps) {
          if (!props.playersRef.current.has(id) || jumpHasExpired(at, nowMs, JUMP_DURATION_MS)) jumps.delete(id);
        }
      for (const shot of props.blasterEventsRef?.current.splice(0, SHOTS_PER_FRAME) ?? []) sound.play(weaponAction(shot.weaponId ?? "").kind);
      if (!local) {
        silence();
        return;
      }
      previous ??= { x: local.x, z: local.z };
      const moving = advanceDeferredAvatarPosition(previous, local, deltaS, true);
      const keys = props.heldKeysRef?.current;
      const sprinting = Boolean(keys?.has("ShiftLeft") || keys?.has("ShiftRight"));
      updateFootstepSound(moving && !local.vehicleId && !local.sittingPropId, sprinting, deltaS);
      updateVehicleEngineSound(!!local.vehicleId, moving && !!local.vehicleId);
    },
    silence,
    dispose() {
      window.removeEventListener("pointerdown", sound.prime, true);
      window.removeEventListener("keydown", sound.prime);
      sound.dispose();
      silence();
    },
  };
}
