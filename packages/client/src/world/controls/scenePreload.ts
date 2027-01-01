/** View controls announce intent without creating a dependency from world to UI. */
export const SCENE_PRELOAD_EVENT = "gamverse:prepare-3d";
// A 144 Hz display has less than 7 ms per frame. Only start the asynchronous import here.
const PRELOAD_IDLE_BUDGET_MS = 1;
const MAX_IDLE_ATTEMPTS = 8;

export function requestScenePreload(): void {
  window.dispatchEvent(new Event(SCENE_PRELOAD_EVENT));
}

/** No timer or callback is scheduled until the user points at a 3D control. */
export function listenForScenePreload(target: Window, preload: () => void): () => void {
  let idleId: number | undefined;
  let requested = false;
  const intent = () => {
    if (requested || target.document.hidden) return;
    const connection = (target.navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData || !target.requestIdleCallback) return;
    requested = true;
    let attempts = 0;
    const tryIdle = (deadline: IdleDeadline) => {
      idleId = undefined;
      if (target.document.hidden || connection?.saveData) requested = false;
      else if (deadline.timeRemaining() >= PRELOAD_IDLE_BUDGET_MS) preload();
      else if (++attempts < MAX_IDLE_ATTEMPTS) idleId = target.requestIdleCallback(tryIdle);
      else requested = false;
    };
    idleId = target.requestIdleCallback(tryIdle);
  };
  target.addEventListener(SCENE_PRELOAD_EVENT, intent);
  return () => {
    target.removeEventListener(SCENE_PRELOAD_EVENT, intent);
    if (idleId !== undefined) target.cancelIdleCallback(idleId);
  };
}
