import * as THREE from "three";

/** Light from the north-west and high up, so that shadows fall to the south-east as in the 2D sprites. */
export const SUN_DIRECTION = new THREE.Vector3(-0.42, 1, -0.34).normalize();
const SUN_DISTANCE_M = 120;
/** Ground in the sun shows its painted colour; in the shade the violet of the 2D shadows. */
const SUN_INTENSITY = 1.75, SKY_INTENSITY = 1.57;
/** Light without shadows from the viewer's side, or every wall that looks south would be dim. */
const FILL_DIRECTION = new THREE.Vector3(0.25, 0.3, 1).normalize(), FILL_INTENSITY = 0.98;
const SUN_COLOUR = 0xfff1d8, SKY_COLOUR = 0xfff8f0, BOUNCE_COLOUR = 0xc3b2dc, HORIZON_COLOUR = 0xcfeaff;
/** Shadows are drawn this far around the viewer: fine ones close by, coarse ones when the camera is far away. */
const NEAR_SHADOW_HALF_M = 44, FAR_SHADOW_HALF_M = 130, FAR_CAMERA_M = 55;
const SHADOW_MAP_PX = 2048;
const FOG_NEAR_M = 70, FOG_PER_CAMERA_HEIGHT = 3;

/** Sun, sky and haze of a painted map, tuned so that a painted colour looks the same in 3D as in 2D. */
export class PaintedLight {
  readonly root = new THREE.Group();
  private readonly sun = new THREE.DirectionalLight(SUN_COLOUR, SUN_INTENSITY);
  private readonly fog = new THREE.Fog(HORIZON_COLOUR, FOG_NEAR_M, FOG_NEAR_M * 2);

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // Film tone mapping washes flat pixel colours out.
    renderer.toneMapping = THREE.NoToneMapping;
    scene.background = new THREE.Color(HORIZON_COLOUR);
    scene.fog = this.fog;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(SHADOW_MAP_PX, SHADOW_MAP_PX);
    this.sun.shadow.camera.far = SUN_DISTANCE_M * 2;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    const fill = new THREE.DirectionalLight(SKY_COLOUR, FILL_INTENSITY);
    fill.position.copy(FILL_DIRECTION);
    this.root.name = "Light of a painted map";
    this.root.add(fill);
    this.root.add(new THREE.HemisphereLight(SKY_COLOUR, BOUNCE_COLOUR, SKY_INTENSITY), this.sun, this.sun.target);
    this.followShadows(new THREE.Vector3(), new THREE.Vector3(0, 10, 0));
  }

  /** The haze begins farther away the higher the camera is, so that a whole map stays clear from above. */
  followHaze(camera: THREE.Vector3): void {
    this.fog.near = FOG_NEAR_M + Math.max(0, camera.y) * FOG_PER_CAMERA_HEIGHT;
    this.fog.far = this.fog.near * 2;
  }

  /** Centres the shadows on the place the viewer looks at. Call it right before the shadow map is drawn again. */
  followShadows(focus: THREE.Vector3, camera: THREE.Vector3): void {
    const half = camera.distanceTo(focus) > FAR_CAMERA_M ? FAR_SHADOW_HALF_M : NEAR_SHADOW_HALF_M, box = this.sun.shadow.camera;
    if (box.right !== half) { box.left = box.bottom = -half; box.right = box.top = half; box.updateProjectionMatrix(); }
    // Whole steps keep the edges of shadows from crawling while the viewer walks.
    const step = ((half * 2) / SHADOW_MAP_PX) * 32, x = Math.round(focus.x / step) * step, z = Math.round(focus.z / step) * step;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.copy(SUN_DIRECTION).multiplyScalar(SUN_DISTANCE_M).add(this.sun.target.position);
  }

  dispose(): void { this.sun.shadow.dispose(); }
}
