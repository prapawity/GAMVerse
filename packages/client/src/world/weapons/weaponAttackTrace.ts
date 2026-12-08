import * as THREE from "three";

const MIN_TRACE_LENGTH_M = 0.02;
const SWORD_WAVE_START_M = 0.15;
const SWORD_WAVE_RANGE_M = 1.25;
const SWORD_WAVE_DURATION_MS = 300;
const SWORD_WAVE_RADIUS_M = 0.34;
const SWORD_WAVE_WIDTH_M = 0.065;
const wavePaths = new WeakMap<THREE.Group, { start: THREE.Vector3; direction: THREE.Vector3; rangeM: number }>();

/** Short cosmetic sword waves use the existing validated attack direction, without extending the hit range. */
export function createWeaponAttackTrace(start: THREE.Vector3, end: THREE.Vector3, kind = "blaster"): THREE.Group {
  const trace = new THREE.Group();
  const direction = end.clone().sub(start);
  const lengthM = Math.max(direction.length(), MIN_TRACE_LENGTH_M);
  if (direction.lengthSq() === 0) direction.set(0, 0, -1);
  else direction.normalize();
  if (kind === "blade") {
    trace.position.copy(start).addScaledVector(direction, SWORD_WAVE_START_M);
    trace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
    const material = new THREE.MeshBasicMaterial({ color: 0xb8f3ff, transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const crescent = new THREE.Mesh(new THREE.RingGeometry(SWORD_WAVE_RADIUS_M, SWORD_WAVE_RADIUS_M + SWORD_WAVE_WIDTH_M,
      24, 1, -Math.PI * 0.6, Math.PI * 1.2), material);
    crescent.rotation.z = -Math.PI / 4;
    trace.add(crescent);
    wavePaths.set(trace, { start: start.clone(), direction, rangeM: Math.min(lengthM, SWORD_WAVE_RANGE_M) });
    return trace;
  }
  trace.position.copy(start).add(end).multiplyScalar(0.5);
  trace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  const layers = kind === "staff" ? [] : kind === "bow"
    ? [{ radiusM: 0.018, color: 0xe2c695, opacity: 1 }]
    : [{ radiusM: 0.065, color: 0xfb8500, opacity: 0.9 }, { radiusM: 0.026, color: 0xfffbe8, opacity: 1 }];
  for (const layer of layers) {
    const material = new THREE.MeshBasicMaterial({ color: layer.color, transparent: true, opacity: layer.opacity,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false });
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(layer.radiusM, layer.radiusM, lengthM, 10, 1, true), material);
    ray.renderOrder = 20;
    trace.add(ray);
  }
  return trace;
}

export function updateWeaponAttackTrace(trace: THREE.Group, elapsedMs: number): void {
  const path = wavePaths.get(trace);
  if (!path) return;
  const progress = Math.max(0, Math.min(1, elapsedMs / SWORD_WAVE_DURATION_MS));
  trace.position.copy(path.start).addScaledVector(path.direction, SWORD_WAVE_START_M + (path.rangeM - SWORD_WAVE_START_M) * progress);
  trace.scale.setScalar(0.8 + progress * 0.35);
  for (const child of trace.children) {
    const material = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
    material.opacity = 0.85 * (1 - progress);
  }
}
