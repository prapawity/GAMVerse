import { isKeyChord } from "../keyChord";
import type { NearbyVehicle } from "../vehicles/vehicleLocations";
import type { WorldProps } from "../worldProps";

/** These controls follow the office, not the lifetime of either canvas. */
export function listenForOfficeKeys(target: Window, read: () => WorldProps, near: () => NearbyVehicle | null) {
  let ghostKeyHeld = false;
  const stopGhost = () => {
    if (!ghostKeyHeld) return;
    ghostKeyHeld = false;
    read().onGhostModeChange?.(false);
  };
  const down = (event: KeyboardEvent) => {
    if (isKeyChord(event) || event.repeat || (event.code !== "KeyE" && event.code !== "KeyG")) return;
    const props = read();
    if (props.appPaused || props.buildMode || props.mapEditMode) return;
    const field = event.target;
    if (field instanceof HTMLElement && (field.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(field.tagName))) return;
    if (event.code === "KeyG") {
      if (ghostKeyHeld) return;
      event.preventDefault();
      ghostKeyHeld = true;
      props.onGhostModeChange?.(true);
      return;
    }
    if (field instanceof HTMLElement && field.tagName === "BUTTON") return;
    const local = props.playersRef.current.get(props.localSessionIdRef.current ?? "");
    const vehicle = near();
    if (!local?.vehicleId && !vehicle) return;
    event.preventDefault();
    if (local?.vehicleId) props.onVehicleInteract?.("");
    else if (vehicle) props.onVehicleInteract?.(vehicle.vehicleId, vehicle.propId);
  };
  const up = (event: KeyboardEvent) => {
    if (event.code === "KeyG") stopGhost();
  };
  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);
  target.addEventListener("blur", stopGhost);
  return () => {
    target.removeEventListener("keydown", down);
    target.removeEventListener("keyup", up);
    target.removeEventListener("blur", stopGhost);
    stopGhost();
  };
}
