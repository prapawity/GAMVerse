import * as THREE from "three";
import type { RoomLayoutProp } from "@gammyverse/shared";
import { pixelSpriteSizeM, type PixelSpriteEntry } from "../assets/pixelSprites/pixelSprites";
import { propAnimationPhase, SWAY_AMPLITUDE_PX } from "../assets/pixelSprites/pixelSpriteAnimation";
import { StaticSceneGroup } from "./staticSceneGroup";
import type { RoadsideSceneryVisibility } from "./roadsideScenery";

const ALPHA_CUTOFF = 0.5;
const SWAY_SPEED_RAD_PER_S = 1.6;
const BLOB_SHADOW_OPACITY = 0.28;
const BLOB_SHADOW_RADIUS_RATIO = 0.42;
const BLOB_SHADOW_LIFT_M = 0.012;

/** Shared clock for every instanced sprite batch; `updateInstancedPixelSprites` advances it. */
const shared = { uTime: { value: 0 }, uSwayScale: { value: 1 } };
export function updateInstancedPixelSprites(nowMs: number, reduceMotion: boolean): void {
  shared.uTime.value = nowMs / 1000;
  shared.uSwayScale.value = reduceMotion ? 0 : 1;
}

const VERTEX = /* glsl */ `
  uniform vec2 uSize;
  uniform float uSway;
  uniform float uTime;
  uniform float uSwayScale;
  attribute float aPhase;
  varying vec2 vUv;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vec4 base = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    // Upright (cylindrical) billboard: turn around Y to face the camera, never tip over.
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-5, 0.0, 0.0));
    float h = position.y;
    float sway = sin(uTime * ${SWAY_SPEED_RAD_PER_S.toFixed(2)} + aPhase * 6.2831853) * uSway * uSwayScale * h * h;
    vec3 world = base.xyz + right * (position.x * uSize.x + sway) + vec3(0.0, h * uSize.y, 0.0);
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec4 colour = texture2D(map, vUv);
    if (colour.a < ${ALPHA_CUTOFF.toFixed(2)}) discard;
    gl_FragColor = vec4(colour.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

let quad: THREE.PlaneGeometry | null = null;
/** Unit quad with its bottom edge on y = 0, x in [-0.5, 0.5]. */
function spriteQuad(): THREE.PlaneGeometry {
  if (quad) return quad;
  quad = new THREE.PlaneGeometry(1, 1);
  quad.translate(0, 0.5, 0);
  return quad;
}

const materials = new Map<string, THREE.ShaderMaterial>();
function batchMaterial(entry: PixelSpriteEntry): THREE.ShaderMaterial {
  let material = materials.get(entry.file);
  if (material) return material;
  const texture = new THREE.TextureLoader().load(entry.file);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  const { widthM, heightM } = pixelSpriteSizeM(entry);
  material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsLib.fog,
      map: { value: texture },
      uSize: { value: new THREE.Vector2(widthM, heightM) },
      uSway: { value: entry.animation === "sway" ? SWAY_AMPLITUDE_PX / entry.pxPerM : 0 },
      uTime: shared.uTime,
      uSwayScale: shared.uSwayScale,
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    fog: true,
    side: THREE.DoubleSide,
  });
  materials.set(entry.file, material);
  return material;
}

let blobGeometry: THREE.CircleGeometry | null = null;
let blobMaterial: THREE.MeshBasicMaterial | null = null;

/**
 * One draw call per sprite per roadside chunk (plus one for blob shadows),
 * instead of one per prop. Sway runs in the vertex shader, so animating costs
 * one uniform update per frame for the whole map.
 */
export function createInstancedPixelSpriteBatches(entry: PixelSpriteEntry, props: readonly RoomLayoutProp[], world: { width: number; depth: number }, roadside: RoadsideSceneryVisibility): THREE.Object3D[] {
  const { widthM } = pixelSpriteSizeM(entry);
  const material = batchMaterial(entry);
  blobGeometry ??= new THREE.CircleGeometry(1, 20);
  blobMaterial ??= new THREE.MeshBasicMaterial({ color: "#281e30", transparent: true, opacity: BLOB_SHADOW_OPACITY, depthWrite: false });
  const matrix = new THREE.Matrix4();
  const shadowMatrix = new THREE.Matrix4();
  const shadowRotation = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  const shadowScale = new THREE.Matrix4().makeScale(widthM * BLOB_SHADOW_RADIUS_RATIO, widthM * BLOB_SHADOW_RADIUS_RATIO * 0.6, 1);
  return roadside.splitInstancedProps(props).map(placements => {
    const batch = new StaticSceneGroup();
    batch.name = `Instanced pixel sprite ${entry.file}`;
    const sprites = new THREE.InstancedMesh(spriteQuad(), material, placements.length);
    const shadows = new THREE.InstancedMesh(blobGeometry!, blobMaterial!, placements.length);
    const phases = new Float32Array(placements.length);
    const phaseAttribute = new THREE.InstancedBufferAttribute(phases, 1);
    sprites.geometry = spriteQuad().clone();
    sprites.geometry.setAttribute("aPhase", phaseAttribute);
    const spriteMatrices: THREE.Matrix4[] = [];
    const shadowMatrices: THREE.Matrix4[] = [];
    const allPhases = placements.map(prop => propAnimationPhase(prop.id));
    placements.forEach((prop, index) => {
      matrix.makeTranslation(prop.x + world.width / 2, prop.elevation ?? 0, prop.z + world.depth / 2);
      spriteMatrices.push(matrix.clone());
      shadowMatrix.copy(matrix).multiply(new THREE.Matrix4().makeTranslation(0, BLOB_SHADOW_LIFT_M, 0)).multiply(shadowRotation).multiply(shadowScale);
      shadowMatrices.push(shadowMatrix.clone());
    });
    const apply = (visible: readonly boolean[] | null) => {
      let count = 0;
      placements.forEach((_, index) => {
        if (visible && !visible[index]) return;
        sprites.setMatrixAt(count, spriteMatrices[index]!);
        shadows.setMatrixAt(count, shadowMatrices[index]!);
        phases[count] = allPhases[index]!;
        count += 1;
      });
      sprites.count = shadows.count = count;
      sprites.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = true;
      phaseAttribute.needsUpdate = true;
      batch.visible = count > 0;
    };
    apply(null);
    for (const mesh of [sprites, shadows]) {
      // The quad grows in the shader, so geometry bounds would cull wrongly; roadside chunks cull instead.
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.userData.sharedRoomPropMaterials = true;
    }
    shadows.userData.sharedRoomPropGeometry = true;
    batch.add(shadows, sprites);
    roadside.registerInstances(placements.map(prop => prop.id), apply);
    return batch;
  });
}
