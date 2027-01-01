export const kartKeys = new Set(["KeyW", "KeyS", "KeyA", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);

export function kartIntent(keys: ReadonlySet<string>) {
  const pressed = (key: string, arrow: string) => Number(keys.has(key) || keys.has(arrow));
  return {
    throttle: pressed("KeyW", "ArrowUp") - pressed("KeyS", "ArrowDown"),
    steer: pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft"),
    drift: keys.has("Space"),
  };
}
