/** Box extrema, sphere centre and radius, transferable from a worker without Three.js. */
export function modelBounds(position: Float32Array): Float64Array<ArrayBuffer> {
  const bounds = new Float64Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, 0, 0, 0, 0]);
  for (let at = 0; at < position.length; at += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      const value = position[at + axis]!;
      bounds[axis] = Math.min(bounds[axis]!, value);
      bounds[axis + 3] = Math.max(bounds[axis + 3]!, value);
    }
  }
  if (!position.length) return bounds;
  for (let axis = 0; axis < 3; axis += 1) bounds[axis + 6] = (bounds[axis]! + bounds[axis + 3]!) * 0.5;
  let radiusSquared = 0;
  for (let at = 0; at < position.length; at += 3) {
    const x = position[at]! - bounds[6]!, y = position[at + 1]! - bounds[7]!, z = position[at + 2]! - bounds[8]!;
    radiusSquared = Math.max(radiusSquared, x * x + y * y + z * z);
  }
  bounds[9] = Math.sqrt(radiusSquared);
  return bounds;
}
