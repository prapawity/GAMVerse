import * as THREE from "three";
import { pixelSpriteForRotation, pixelSpriteImages, pixelSpriteSizeM, type PixelSpriteEntry } from "../assets/pixelSprites/pixelSprites";
import { propAnimationFrame, propAnimationPhase, propAnimationTick, STEAM_HEADROOM_PX } from "../assets/pixelSprites/pixelSpriteAnimation";
import { pixelSpriteFrames } from "../assets/pixelSprites/pixelSpriteFrames";

const ALPHA_CUTOFF = 0.5;
const BLOB_SHADOW_OPACITY = 0.28;
const BLOB_SHADOW_RADIUS_RATIO = 0.42;
const BLOB_SHADOW_LIFT_M = 0.012;

const stillMaterials = new Map<string, FaceMaterial>();
const frameMaterials = new Map<string, FaceMaterial[]>();
let blobGeometry: THREE.CircleGeometry | null = null;
let blobMaterial: THREE.MeshBasicMaterial | null = null;

function pixelTexture(texture: THREE.Texture): THREE.Texture {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

type FaceMaterial = THREE.SpriteMaterial | THREE.MeshBasicMaterial;
const spriteMaterial = (map: THREE.Texture, fixed = false): FaceMaterial => fixed
  ? new THREE.MeshBasicMaterial({ map, alphaTest: ALPHA_CUTOFF, transparent: false, side: THREE.DoubleSide })
  : new THREE.SpriteMaterial({ map, alphaTest: ALPHA_CUTOFF, transparent: false });
const materialKey = (entry: PixelSpriteEntry) => `${entry.file}|${entry.facing ?? "camera"}`;

function stillMaterial(entry: PixelSpriteEntry): FaceMaterial {
  const key = materialKey(entry);
  let material = stillMaterials.get(key);
  if (!material) stillMaterials.set(key, (material = spriteMaterial(pixelTexture(new THREE.TextureLoader().load(entry.file)), entry.facing === "fixed")));
  return material;
}

let fixedFaceGeometry: THREE.PlaneGeometry | null = null;
/** Unit plane standing on y = 0 and facing +Z (the prop's front). */
function fixedFace(): THREE.PlaneGeometry {
  if (!fixedFaceGeometry) { fixedFaceGeometry = new THREE.PlaneGeometry(1, 1); fixedFaceGeometry.translate(0, 0.5, 0); }
  return fixedFaceGeometry;
}

/** Shared per-sprite frame materials, built once the source image has loaded. */
function animationMaterials(entry: PixelSpriteEntry): FaceMaterial[] | null {
  const cached = frameMaterials.get(materialKey(entry));
  if (cached) return cached;
  const set = pixelSpriteFrames(entry, pixelSpriteImages.get(entry));
  if (!set) return null;
  const materials = set.frames.map(frame => spriteMaterial(pixelTexture(new THREE.CanvasTexture(frame)), entry.facing === "fixed"));
  frameMaterials.set(materialKey(entry), materials);
  return materials;
}

type AnimatedSprite = { sprite: THREE.Sprite | THREE.Mesh; entry: PixelSpriteEntry; root: THREE.Object3D; phase?: number; seenAttached: boolean };
const animated = new Set<AnimatedSprite>();
let lastTick = -1;

/**
 * Advance living props (sway, screens, steam) at the shared animation tick.
 * Cheap: it only swaps a shared material when the tick changes.
 */
export function updatePixelSpriteAnimations(nowMs: number, reduceMotion: boolean): void {
  const tick = reduceMotion ? 0 : propAnimationTick(nowMs);
  if (tick === lastTick || !animated.size) return;
  lastTick = tick;
  for (const item of animated) {
    // The sprite group sits in a prop pivot; the pivot leaves the scene when the prop is removed.
    const attached = Boolean(item.root.parent?.parent);
    if (!attached) { if (item.seenAttached) animated.delete(item); continue; }
    item.seenAttached = true;
    if (!item.sprite.visible || !item.root.visible) continue;
    const materials = animationMaterials(item.entry);
    if (!materials) continue;
    item.phase ??= propAnimationPhase(String(item.root.userData.roomPropId ?? item.root.uuid));
    (item.sprite as THREE.Mesh).material = materials[propAnimationFrame(tick, item.phase)]! as THREE.MeshBasicMaterial;
    item.sprite.scale.y = item.sprite.userData.framedHeightM as number;
  }
}

/**
 * A prop drawn as its pixel sprite standing on the ground, always facing the
 * camera, with a flat blob shadow. Textures and materials are shared by every
 * prop using the same sprite, so the caller must not dispose them.
 */
export function createPixelSpriteObject(entry: PixelSpriteEntry): THREE.Group {
  const { widthM, heightM } = pixelSpriteSizeM(entry);
  const headroomM = entry.animation === "steam" ? STEAM_HEADROOM_PX / entry.pxPerM : 0;
  const group = new THREE.Group();
  group.userData.pixelSprite = true;
  // Flat faces keep the prop's rotation (a monitor must not turn its screen to follow the camera); the rest are sprites.
  const sprite = entry.facing === "fixed"
    ? new THREE.Mesh(fixedFace(), stillMaterial(entry) as THREE.MeshBasicMaterial)
    : new THREE.Sprite(stillMaterial(entry) as THREE.SpriteMaterial);
  if (sprite instanceof THREE.Sprite) sprite.center.set(0.5, 0);
  else { sprite.userData.sharedRoomPropGeometry = true; sprite.userData.sharedRoomPropMaterials = true; }
  sprite.scale.set(widthM, heightM, 1);
  sprite.userData.framedHeightM = heightM + headroomM;
  group.add(sprite);
  if (entry.animation) animated.add({ sprite, entry, root: group, seenAttached: false });
  blobGeometry ??= new THREE.CircleGeometry(1, 20);
  blobMaterial ??= new THREE.MeshBasicMaterial({ color: "#281e30", transparent: true, opacity: BLOB_SHADOW_OPACITY, depthWrite: false });
  const blob = new THREE.Mesh(blobGeometry, blobMaterial);
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(widthM * BLOB_SHADOW_RADIUS_RATIO, widthM * BLOB_SHADOW_RADIUS_RATIO * 0.6, 1);
  blob.position.y = BLOB_SHADOW_LIFT_M;
  blob.userData.sharedRoomPropGeometry = true;
  blob.userData.sharedRoomPropMaterials = true;
  group.add(blob);
  return group;
}

const directionalQuaternion = new THREE.Quaternion();
const directionalEuler = new THREE.Euler();
const cameraForward = new THREE.Vector3();

/**
 * A sprite drawn from an object's four quarter-turn renders (like the 2D map). Before each render it picks the render
 * matching the object's yaw relative to the camera. A subclass, so clones (vehicles are cloned per player) keep it.
 */
class DirectionalPixelSprite extends THREE.Sprite {
  override onBeforeRender(_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.Camera): void {
    const entry = this.userData.directionalEntry as PixelSpriteEntry | undefined;
    if (!entry) return;
    camera.getWorldDirection(cameraForward);
    // The 2D map looks north (-z) and its turn 0 faces the viewer; measure the camera's azimuth from that view.
    const cameraYaw = Math.atan2(cameraForward.x, cameraForward.z) - Math.PI;
    this.getWorldQuaternion(directionalQuaternion);
    const yaw = directionalEuler.setFromQuaternion(directionalQuaternion, "YXZ").y;
    const turned = pixelSpriteForRotation(entry, yaw - cameraYaw, 0).entry;
    if (this.userData.directionalFile === turned.file) return;
    this.userData.directionalFile = turned.file;
    this.material = stillMaterial(turned) as THREE.SpriteMaterial;
    const { widthM, heightM } = pixelSpriteSizeM(turned);
    this.scale.set(widthM, heightM, 1);
  }
}

/** A 2.5D object for props whose carved voxel model reads poorly (vehicles). Shared materials: do not dispose. */
export function createDirectionalSpriteObject(entry: PixelSpriteEntry): THREE.Group {
  const group = new THREE.Group();
  group.userData.pixelSprite = true;
  group.userData.realScale = true;
  const first = pixelSpriteForRotation(entry, 0, 0).entry;
  const sprite = new DirectionalPixelSprite(stillMaterial(first) as THREE.SpriteMaterial);
  sprite.userData.directionalEntry = entry;
  sprite.userData.sharedRoomPropMaterials = true;
  sprite.center.set(0.5, 0);
  const { widthM, heightM } = pixelSpriteSizeM(first);
  sprite.scale.set(widthM, heightM, 1);
  group.add(sprite);
  return group;
}
