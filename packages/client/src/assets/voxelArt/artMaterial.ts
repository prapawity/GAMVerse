import * as THREE from "three";
import { ART_EFFECT } from "@gammyverse/shared";
import type { ArtTexture } from "./artTexture";

const wind = { value: new THREE.Vector2() };
export function setArtWind(x: number, z: number) { wind.value.set(x,z); }
const clock = { value: 0 };
/** Seconds on the clock of all glowing, blinking, steaming and spinning parts, of furniture and people. Hold it still for reduced motion. */
export function setArtClock(seconds: number): void { clock.value = seconds; }

const is = (effect: number) => `abs(vArtEffect - ${effect.toFixed(1)}) < 0.5`;

const VERTEX_DECLARATIONS = /* glsl */ `
attribute vec4 artTexel;
attribute vec4 artMean;
uniform vec2 uWind;
uniform float uArtTime;
// "centroid": without it the edge of a face can pick up a pixel of the neighbouring picture.
centroid varying vec2 vArtTexel;
flat varying float vArtLayer;
flat varying float vArtEffect;
flat varying vec3 vArtMean;
varying float vArtSteam;`;

const VERTEX_MOTION = /* glsl */ `
vArtTexel = artTexel.xy; vArtLayer = artTexel.z; vArtEffect = artTexel.w; vArtMean = pow(artMean.rgb, vec3(2.2)); vArtSteam = 0.0;
float artPhase = 0.0;
#ifdef USE_INSTANCING
  artPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61;
#endif
#ifdef USE_BATCHING
  artPhase = batchingMatrix[3].x * 0.37 + batchingMatrix[3].z * 0.61;
#endif
if (artMean.a > 0.7 && artMean.a < 0.8) {
  float angle = uArtTime * 1.3 + 0.5 * sin(uArtTime * 0.63);
  vec2 hub = vec2(0.0, 66.0 / 32.0);
  transformed.xy = hub + mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * (transformed.xy - hub);
}
if (artMean.a < 0.5) {
  float bend = min(3.0, max(0.0, transformed.y));
  transformed.xz += uWind * bend * (0.032 + 0.025 * sin(1.7 * uArtTime + artPhase + bend * 0.35));
}
if (${is(ART_EFFECT.steam)}) {
  vArtSteam = fract(uArtTime * 0.35 + artPhase + transformed.x * 3.1 + transformed.z * 2.3);
  transformed.y += vArtSteam * 0.22;
}
if (${is(ART_EFFECT.spin)}) {
  float artTurn = uArtTime * 2.0 + artPhase;
  transformed.xz = mat2(cos(artTurn), sin(artTurn), -sin(artTurn), cos(artTurn)) * transformed.xz;
}`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
uniform highp sampler2DArray uArtTexture;
uniform float uArtTime;
centroid varying vec2 vArtTexel;
flat varying float vArtLayer;
flat varying float vArtEffect;
flat varying vec3 vArtMean;
varying float vArtSteam;`;

/** From one art pixel per screen pixel on, single pixels fade into the average colour of their face. */
const FRAGMENT_COLOUR = /* glsl */ `
vec3 artColour = texelFetch(uArtTexture, ivec3(ivec2(vArtTexel), int(vArtLayer + 0.5)), 0).rgb;
float artPixelsPerScreenPixel = max(length(dFdx(vArtTexel)), length(dFdy(vArtTexel)));
diffuseColor.rgb *= mix(artColour, vArtMean, smoothstep(1.2, 4.0, artPixelsPerScreenPixel));`;

const FRAGMENT_LIGHT = /* glsl */ `
if (${is(ART_EFFECT.glow)}) totalEmissiveRadiance += diffuseColor.rgb * (0.55 + 0.2 * sin(uArtTime * 2.0));
if (${is(ART_EFFECT.blink)}) totalEmissiveRadiance += diffuseColor.rgb * step(0.5, fract(uArtTime * 0.7)) * 1.2;
if (${is(ART_EFFECT.steam)}) { if (vArtSteam > 0.8) discard; totalEmissiveRadiance += vec3(0.35); }`;

/** The one material of every model on the map. Works for single, instanced and batched meshes. */
export function createArtMaterial(texture: ArtTexture): THREE.MeshLambertMaterial {
  // Models have no underside, so the sides that face the light must cast the shadow; back faces would leave holes in it.
  const material = new THREE.MeshLambertMaterial({ shadowSide: THREE.FrontSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uArtTexture = { value: texture.texture };
    shader.uniforms.uArtTime = clock;
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX_MOTION}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace("#include <map_fragment>", FRAGMENT_COLOUR)
      .replace("#include <emissivemap_fragment>", FRAGMENT_LIGHT);
  };
  material.customProgramCacheKey = () => "voxel-art";
  // Three does not copy the hooks above, and a faded copy of a person must keep its pictures.
  material.clone = () => createArtMaterial(texture) as ReturnType<typeof material.clone>;
  return material;
}
