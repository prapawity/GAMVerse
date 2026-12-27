import * as THREE from "three";
import { personSettings } from "../settings/browserSettings";
import { worldLabels } from "./worldLabels";

export type WorldDestination = { x: number; z: number };

const BEACON_SPIN_RAD_PER_S = 1.2;
const BEACON_PULSE_HZ = 1.4;
const OFFSCREEN_INDICATOR_SIZE_PX = 44;

/** Glowing rings drawn in code at the active world-space destination. */
export function createWorldDestinationBeacon(host: HTMLElement, scene: THREE.Scene) {
  // Keep a small screen-space marker only when the destination is outside the
  // camera view. The destination itself is marked by procedural rings.
  const offscreenIndicator = document.createElement("div");
  offscreenIndicator.className = "world-destination-beacon";
  offscreenIndicator.setAttribute("role", "img");
  const labelDestination = () => offscreenIndicator.setAttribute("aria-label", worldLabels().offscreenDestination);
  labelDestination();
  const unsubscribe = personSettings.subscribe(labelDestination);
  Object.assign(offscreenIndicator.style, {
    position: "fixed",
    zIndex: "25",
    display: "none",
    width: `${OFFSCREEN_INDICATOR_SIZE_PX}px`,
    height: `${OFFSCREEN_INDICATOR_SIZE_PX}px`,
    pointerEvents: "none",
    transform: "translate(-50%, -50%)",
    filter: "drop-shadow(0 0 8px rgba(157, 110, 255, .65))",
    color: "#d8c4ff",
  } satisfies Partial<CSSStyleDeclaration>);

  const outerRing = document.createElement("span");
  Object.assign(outerRing.style, {
    position: "absolute",
    inset: "3px",
    borderRadius: "50%",
    border: "2px solid rgba(211, 183, 255, .95)",
    boxShadow: "inset 0 0 8px rgba(191, 148, 255, .55), 0 0 7px rgba(191, 148, 255, .65)",
    boxSizing: "border-box",
  } satisfies Partial<CSSStyleDeclaration>);
  const innerRing = document.createElement("span");
  Object.assign(innerRing.style, {
    position: "absolute",
    inset: "9px",
    borderRadius: "50%",
    border: "1px dashed rgba(232, 216, 255, .95)",
    boxSizing: "border-box",
  } satisfies Partial<CSSStyleDeclaration>);
  const center = document.createElement("span");
  Object.assign(center.style, {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    transform: "translate(-50%, -50%)",
    background: "#fff",
    boxShadow: "0 0 5px 3px rgba(201, 162, 255, .95), 0 0 13px 6px rgba(148, 102, 255, .55)",
  } satisfies Partial<CSSStyleDeclaration>);
  offscreenIndicator.append(outerRing, innerRing, center);
  document.body.appendChild(offscreenIndicator);

  const modelRoot = new THREE.Group();
  modelRoot.name = "Automove destination magic circle";
  modelRoot.visible = false;
  modelRoot.renderOrder = 10;
  scene.add(modelRoot);

  const target = new THREE.Vector3();
  let hasTarget = false;
  let lastFrameAt = performance.now();
  const ringMaterial = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const flat = (mesh: THREE.Mesh) => { mesh.rotation.x = -Math.PI / 2; return mesh; };
  const outer = flat(new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 48), ringMaterial(0xc9a2ff, 0.9)));
  const dashes = new THREE.Group();
  for (let i = 0; i < 12; i += 1) {
    const dash = flat(new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 6, 1, (i / 12) * Math.PI * 2, Math.PI / 12), ringMaterial(0xe8d8ff, 0.95)));
    dashes.add(dash);
  }
  const core = flat(new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), ringMaterial(0xffffff, 0.85)));
  const glow = flat(new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), ringMaterial(0x9466ff, 0.18)));
  modelRoot.add(glow, outer, dashes, core);
  const disposeModel = (root: THREE.Object3D) => {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
    });
  };

  return {
    setTarget(position: WorldDestination, groundM = 0) {
      target.set(position.x, groundM + 0.025, position.z);
      hasTarget = true;
      modelRoot.position.copy(target);
    },
    clearTarget() {
      hasTarget = false;
      modelRoot.visible = false;
      offscreenIndicator.style.display = "none";
    },
    render(camera: THREE.Camera, visible: boolean) {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - lastFrameAt) / 1000));
      lastFrameAt = now;
      outer.rotation.z += dt * BEACON_SPIN_RAD_PER_S;
      dashes.rotation.y -= dt * BEACON_SPIN_RAD_PER_S * 1.4;
      core.scale.setScalar(1 + 0.25 * Math.sin(now / 1000 * Math.PI * 2 * BEACON_PULSE_HZ));
      if (!hasTarget || !visible || host.clientWidth <= 0 || host.clientHeight <= 0) {
        modelRoot.visible = false;
        offscreenIndicator.style.display = "none";
        return;
      }
      camera.updateMatrixWorld();
      const projected = target.clone().project(camera);
      const offscreen = projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1;
      modelRoot.visible = !offscreen;
      offscreenIndicator.style.display = offscreen ? "block" : "none";
      if (!offscreen) return;

      if (projected.z < -1) { projected.x *= -1; projected.y *= -1; }
      // Keep an edge indicator when following the character puts the target
      // outside the camera view. The world marker remains pinned to its spot.
      projected.x = THREE.MathUtils.clamp(projected.x, -0.9, 0.9);
      projected.y = THREE.MathUtils.clamp(projected.y, -0.9, 0.9);
      const bounds = host.getBoundingClientRect();
      offscreenIndicator.style.opacity = "0.82";
      offscreenIndicator.style.left = `${bounds.left + (projected.x * 0.5 + 0.5) * bounds.width}px`;
      offscreenIndicator.style.top = `${bounds.top + (-projected.y * 0.5 + 0.5) * bounds.height}px`;
      const rotation = now / 90;
      outerRing.style.transform = `rotate(${rotation}deg)`;
      innerRing.style.transform = `rotate(${-rotation * 1.4}deg)`;
    },
    dispose() {
      hasTarget = false;
      scene.remove(modelRoot);
      disposeModel(modelRoot);
      unsubscribe();
      offscreenIndicator.remove();
    },
  };
}
