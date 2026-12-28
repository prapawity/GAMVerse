import * as THREE from "three";
import type { DomeShape } from "./proximityGroupShape";
import { domeReachesRoom, type DomeRoom } from "./proximityDomeRooms";
import { PROXIMITY_DOME } from "./proximityDomeStyle";

const VERTEX = `
  varying vec3 domeWorld;
  varying vec3 domeNormal;
  varying vec3 domeToEye;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.0);
    domeWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    domeNormal = normalMatrix * normal;
    domeToEye = -eye.xyz;
    gl_Position = projectionMatrix * eye;
  }
`;
const FRAGMENT = `
  uniform vec3 tint;
  uniform float domeOpacity;
  uniform sampler2D roomMask;
  uniform int roomCount;
  uniform vec2 roomOffset;
  varying vec3 domeWorld;
  varying vec3 domeNormal;
  varying vec3 domeToEye;
  void main() {
    vec2 at = domeWorld.xz - roomOffset;
    for (int i = 0; i < roomCount; i++) {
      vec4 room = texture2D(roomMask, vec2((float(i) + .5) / float(roomCount), .5));
      if (all(lessThanEqual(abs(at - room.xy), room.zw))) discard;
    }
    float rim = pow(1.0 - abs(dot(normalize(domeNormal), normalize(domeToEye))), 2.0);
    gl_FragColor = vec4(mix(tint, vec3(1.0), .12 + rim * .45), domeOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** A single transparent surface, clipped over indoor footprints without altering voice membership. */
export function createDomeMaterial() {
  const blank = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  blank.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
    opacity: PROXIMITY_DOME.opacity,
    uniforms: { tint: { value: new THREE.Color(PROXIMITY_DOME.ownColour) }, domeOpacity: { value: PROXIMITY_DOME.opacity }, roomMask: { value: blank }, roomCount: { value: 0 }, roomOffset: { value: new THREE.Vector2() } },
  });
  let masked: readonly DomeRoom[] = [], texture = blank;
  return {
    material,
    update(own: boolean, shape: DomeShape, rooms: readonly DomeRoom[], offset: { x: number; z: number }) {
      material.uniforms.tint!.value.setHex(own ? PROXIMITY_DOME.ownColour : PROXIMITY_DOME.otherColour);
      material.uniforms.roomOffset!.value.set(offset.x, offset.z);
      const local = { ...shape, x: shape.x - offset.x, z: shape.z - offset.z };
      const next = rooms.filter(room => domeReachesRoom(local, room));
      if (next.length === masked.length && next.every((room, i) => room === masked[i])) return;
      masked = next;
      texture.dispose();
      const data = new Float32Array(Math.max(1, next.length) * 4);
      next.forEach((room, i) => data.set([room.x, room.z, room.width / 2, room.depth / 2], i * 4));
      texture = new THREE.DataTexture(data, Math.max(1, next.length), 1, THREE.RGBAFormat, THREE.FloatType);
      texture.needsUpdate = true;
      material.uniforms.roomMask!.value = texture;
      material.uniforms.roomCount!.value = next.length;
    },
    dispose() { texture.dispose(); material.dispose(); },
  };
}
