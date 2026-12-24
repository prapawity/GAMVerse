import * as THREE from "three";
import type { PaintedLayers } from "./paintedLayers";

/**
 * The one material of all walls and doors. Each face shows a layer of the painted walls or a flat colour. The alpha
 * of the batch colour fades a wall that hides the player: it drops out in a fine pixel pattern, which needs no sorting.
 */
export function createWallMaterial(layers: PaintedLayers): THREE.MeshLambertMaterial {
  // Walls have no underside, so the sides facing the light must cast the shadow.
  const material = new THREE.MeshLambertMaterial({ shadowSide: THREE.FrontSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWallLayers = { value: layers.texture };
    shader.uniforms.uWallSize = { value: new THREE.Vector2(layers.width, layers.height) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
attribute vec3 wallTexel;
attribute vec3 wallColour;
varying vec2 vWallTexel;
flat varying float vWallLayer;
flat varying vec3 vWallColour;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vWallTexel = wallTexel.xy; vWallLayer = wallTexel.z; vWallColour = wallColour;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
uniform highp sampler2DArray uWallLayers;
uniform vec2 uWallSize;
varying vec2 vWallTexel;
flat varying float vWallLayer;
flat varying vec3 vWallColour;
float ditherLimit(vec2 p) {
  const float limits[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  ivec2 cell = ivec2(p) & 3;
  return (limits[cell.y * 4 + cell.x] + 0.5) / 16.0;
}`)
      .replace("#include <map_fragment>", `
if (vWallLayer < -0.5) diffuseColor.rgb *= vWallColour;
else {
  vec4 painted = texture(uWallLayers, vec3(vWallTexel / uWallSize, vWallLayer));
  if (painted.a < 0.5) discard;
  diffuseColor.rgb *= painted.rgb;
}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
if (diffuseColor.a < 0.99 && ditherLimit(gl_FragCoord.xy) > diffuseColor.a) discard;`);
  };
  material.customProgramCacheKey = () => "painted-walls";
  return material;
}
