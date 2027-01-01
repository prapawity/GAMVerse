import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TRANSPORTERS } from "@gammyverse/shared";
import { flightBlend } from "./poweredMotion";
import { boxModelFor, loadBoxModelObject } from "../../assets/boxModels/boxModels";
import { creatureParts, creaturePhase, creaturePose, idleCreaturePhase } from "./creatureMotion";

const MOTION_THRESHOLD_M = 0.001;
const TELEPORT_THRESHOLD_M = 4;
const CREATURE_MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true });
const templates = new Map<string, THREE.Group>();
const jointsOf = new WeakMap<THREE.Group, Map<string, THREE.Object3D>>();

/** Cached templates are cloned by previews, parked mounts and their riders. */
export function createVehicleModelLoader() {
  const models = new Map<string, Promise<{ scene: THREE.Group }>>();
  return (id: string): Promise<{ scene: THREE.Group }> => {
    let model = models.get(id);
    if (!model) {
      const boxModel = boxModelFor(id);
      if (!boxModel) return Promise.reject(new Error(`No model for vehicle ${id}`));
      model = TRANSPORTERS.some(t => t.id === id)
        ? Promise.resolve({ scene: createCreatureRig(id) })
        : loadBoxModelObject(boxModel).then(scene => ({ scene }));
      models.set(id, model);
    }
    return model;
  };
}

/** Neutral joint geometry is shared by every parked and ridden instance of a species. */
export function createCreatureRig(id: string): THREE.Group {
  let template = templates.get(id);
  if (!template) {
    template = new THREE.Group();
    template.userData.realScale = true;
    for (const part of creatureParts(id)) {
      const pieces = part.boxes.map(([x, y, z, w, h, d, colour]) => {
        const geometry = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
        const tint = new THREE.Color(colour), colours = new Float32Array(geometry.getAttribute("position").count * 3);
        for (let index = 0; index < colours.length; index += 3) {
          colours[index] = tint.r; colours[index + 1] = tint.g; colours[index + 2] = tint.b;
        }
        geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
        return geometry;
      });
      if (!pieces.length) continue;
      const geometry = mergeGeometries(pieces, false)!;
      pieces.forEach(piece => piece.dispose());
      const mesh = new THREE.Mesh(geometry, CREATURE_MATERIAL);
      mesh.name = "creature-joint-" + part.joint;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.sharedRoomPropGeometry = mesh.userData.sharedRoomPropMaterials = true;
      template.add(mesh);
    }
    templates.set(id, template);
  }
  return template.clone(true);
}

type Motion = { id: string; x: number; z: number; phase: number; idleS: number; flight: number };

/** Rendered distance drives gait, so a blocked or stationary rider never runs in place. */
export class CreatureMountAnimations {
  private readonly states = new Map<string, Motion>();

  update(root: THREE.Group | undefined, key: string, id: string, x: number, z: number, deltaS: number, animate: boolean, idle: boolean): number {
    let state = this.states.get(key);
    if (!state || state.id !== id) {
      state = { id, x, z, phase: 0, idleS: 0, flight: 0 };
      this.states.set(key, state);
    }
    const distanceM = Math.hypot(x - state.x, z - state.z);
    const moving = animate && distanceM > MOTION_THRESHOLD_M && distanceM < TELEPORT_THRESHOLD_M;
    state.x = x; state.z = z;
    if (moving) state.phase = creaturePhase(id, state.phase, distanceM, deltaS, true);
    else if (animate && idle) state.idleS += deltaS;
    const phase = moving ? state.phase : animate && idle ? idleCreaturePhase(key, state.idleS) : 0;
    state.flight = animate ? flightBlend(id,state.flight,deltaS,moving) : 0;
    const pose = creaturePose(id, phase, moving, state.flight);
    if (root) {
      let joints = jointsOf.get(root);
      // The asynchronous loader may attach the model after the first rendered frame.
      if (!joints?.size) {
        joints = new Map();
        root.traverse(object => {
          if (object.name.startsWith("creature-joint-")) joints!.set(object.name.slice("creature-joint-".length), object);
        });
        jointsOf.set(root, joints);
      }
      for (const [name, transform] of Object.entries(pose.joints)) {
        const joint = joints.get(name);
        if (!joint) continue;
        joint.position.set(...transform.position);
        joint.rotation.set(...transform.rotation);
        joint.updateMatrix();
      }
    }
    return pose.saddleM;
  }

  forget(key: string): void { this.states.delete(key); }
}
