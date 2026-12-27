import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { loadCharacterAsset } from "../assets/characterAssets";
import { isPersonFigure, PersonAnimator } from "../assets/figures/personAnimator";
import { PetAnimator } from "../assets/figures/petAnimator";
import { loadPetModel } from "../assets/figures/petRig";
import { pickCharacterClips, shouldUseProceduralRig } from "./characterClips";
import { CHARACTER_MAX_HEIGHT_M, fitCharacterModel } from "./characterModelFit";
import { greeting } from "./people/personActivity";
import type * as ProceduralMotion from "./proceduralHumanoidMotion";
import { useWorldLabels } from "./worldLabels";

type CharacterPreview3DProps = {
  characterId: string;
  /** The id names a pet instead of a character. */
  pet?: boolean;
  endpoint: string;
  label: string;
  fallbackImage?: string | null;
  /** An owning UI can keep its 2D fallback and show localized status and retry controls. */
  onStateChanged?(state: "loading" | "ready" | "error"): void;
};

const PREVIEW_CAMERA_DISTANCE_HEIGHT_RATIO = 2.5;
const PREVIEW_CAMERA_TARGET_HEIGHT_M = CHARACTER_MAX_HEIGHT_M / 2;
/** Pets are about half as tall as people; here they fill the same stage. */
const PET_ZOOM = 1.9;
/** A chosen pet jumps for joy, then it stands and breathes. */
const PET_GREETING_S = 2.4;
const PREVIEW_MAX_PIXEL_RATIO = 1.5;

export function CharacterPreview3D({ characterId, pet = false, endpoint, label, fallbackImage, onStateChanged }: CharacterPreview3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => onStateChanged?.(loadState), [loadState, onStateChanged]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let setupFrame = 0;
    let cleanup: (() => void) | undefined;
    setLoadState("loading");
    // Let the selected tab and its loading state paint before creating a WebGL context.
    const initialise = () => {
      if (disposed) return;
      let animationFrame = 0;
      let model: THREE.Group | null = null;
      let mixer: THREE.AnimationMixer | null = null;
      let person: PersonAnimator | null = null;
      let animal: PetAnimator | null = null;
      let proceduralMotion: typeof ProceduralMotion | null = null;
      let proceduralRig: ReturnType<typeof ProceduralMotion.createProceduralHumanoidRig> = null;
      let proceduralPhase = 0;
      let shownS = 0;
      let dragPointer: number | null = null;
      let lastPointerX = 0;
      let yaw = 0;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const clock = new THREE.Clock();
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
      camera.position.set(0, PREVIEW_CAMERA_TARGET_HEIGHT_M, CHARACTER_MAX_HEIGHT_M * PREVIEW_CAMERA_DISTANCE_HEIGHT_RATIO);
      camera.lookAt(0, PREVIEW_CAMERA_TARGET_HEIGHT_M, 0);

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      } catch {
        setLoadState("error");
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PREVIEW_MAX_PIXEL_RATIO));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.domElement.className = "character-preview-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.touchAction = "none";
      host.appendChild(renderer.domElement);

      scene.add(new THREE.HemisphereLight(0xeaf8ff, 0x637887, 2.1));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
      keyLight.position.set(-2.6, 4, 4);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0x8ecae6, 1.25);
      rimLight.position.set(3, 2.2, -2.5);
      scene.add(rimLight);

      const platformGeometry = new THREE.CylinderGeometry(0.72, 0.78, 0.055, 48);
      const platformMaterial = new THREE.MeshStandardMaterial({ color: 0xc6e6f1, roughness: 0.5, metalness: 0.08 });
      const platform = new THREE.Mesh(platformGeometry, platformMaterial);
      platform.position.y = -0.035;
      platform.receiveShadow = true;
      scene.add(platform);

      const resize = () => {
        const width = Math.max(host.clientWidth, 1);
        const height = Math.max(host.clientHeight, 1);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);
      resize();

      const onPointerDown = (event: PointerEvent) => {
        dragPointer = event.pointerId;
        lastPointerX = event.clientX;
        renderer.domElement.setPointerCapture(event.pointerId);
        renderer.domElement.style.cursor = "grabbing";
      };
      const onPointerMove = (event: PointerEvent) => {
        if (dragPointer !== event.pointerId) return;
        yaw += (event.clientX - lastPointerX) * 0.012;
        lastPointerX = event.clientX;
      };
      const onPointerUp = (event: PointerEvent) => {
        if (dragPointer !== event.pointerId) return;
        dragPointer = null;
        renderer.domElement.style.cursor = "grab";
      };
      renderer.domElement.style.cursor = "grab";
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointermove", onPointerMove);
      renderer.domElement.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("pointercancel", onPointerUp);

      const showPet = async () => {
        const template = await loadPetModel(characterId);
        if (disposed) return;
        model = SkeletonUtils.clone(template) as THREE.Group;
        model.scale.setScalar(PET_ZOOM);
        animal = new PetAnimator(model);
        scene.add(model);
      };
      const showCharacter = async () => {
        const asset = await loadCharacterAsset(characterId, endpoint);
        if (disposed) return;
        model = SkeletonUtils.clone(asset.scene) as THREE.Group;
        fitCharacterModel(model);
        if (isPersonFigure(model)) {
          person = new PersonAnimator(model, asset.animations[0]);
          scene.add(model);
          return;
        }
        const clips = pickCharacterClips(asset.animations, characterId.startsWith("custom-"));
        if (shouldUseProceduralRig(characterId, clips)) {
          proceduralMotion = await import("./proceduralHumanoidMotion");
          if (disposed) return;
          proceduralRig = proceduralMotion.createProceduralHumanoidRig(model, characterId.startsWith("custom-"));
          if (proceduralRig) proceduralMotion.updateProceduralHumanoidRig(proceduralRig, 0, false, false, false);
        }
        scene.add(model);

        const firstClip = clips.idle ?? clips.walk ?? asset.animations[0];
        // Procedural humanoid models need their rig pose to remain authoritative;
        // a bundled clip can otherwise restore the source T-pose each frame.
        if (!proceduralRig && !reduceMotion && firstClip) {
          mixer = new THREE.AnimationMixer(model);
          mixer.clipAction(firstClip).play();
        }
      };

      const render = () => {
        if (disposed) return;
        const delta = Math.min(clock.getDelta(), 0.05);
        mixer?.update(delta);
        // A greeting when the character is chosen, then it stands and breathes.
        if (person) { shownS += delta; person.update(greeting(shownS, reduceMotion), delta, !reduceMotion); }
        if (animal) { shownS += delta; animal.update({ clip: shownS < PET_GREETING_S ? "happy" : "stand", stride: 0 }, delta, !reduceMotion); }
        if (proceduralRig && proceduralMotion && !reduceMotion) {
          proceduralPhase += delta * 1.8;
          proceduralMotion.updateProceduralHumanoidRig(proceduralRig, proceduralPhase, false, false, true);
        }
        if (model && !reduceMotion && dragPointer === null) yaw += delta * 0.16;
        if (model) model.rotation.y = yaw;
        renderer.render(scene, camera);
        animationFrame = window.requestAnimationFrame(render);
      };
      // Compile before the first visible frame, allowing drivers with parallel shader compilation
      // to finish without repeatedly entering render while the model is still being prepared.
      void (pet ? showPet() : showCharacter()).then(async () => {
        if (disposed) return;
        await renderer.compileAsync(scene, camera);
        if (disposed) return;
        render();
        setLoadState("ready");
      }).catch(() => {
        if (!disposed) setLoadState("error");
      });

      return () => {
        window.cancelAnimationFrame(animationFrame);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointermove", onPointerMove);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("pointercancel", onPointerUp);
        mixer?.stopAllAction();
        person?.dispose();
        // Character assets are cached and shared with the world renderer, so only
        // dispose this preview's own generated geometry and material.
        platformGeometry.dispose();
        platformMaterial.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    };
    setupFrame = window.requestAnimationFrame(() => {
      if (disposed) return;
      setupFrame = window.requestAnimationFrame(() => { cleanup = initialise(); });
    });
    return () => {
      disposed = true;
      window.cancelAnimationFrame(setupFrame);
      cleanup?.();
    };
  }, [characterId, pet, endpoint]);

  const labels = useWorldLabels();
  return <div ref={hostRef} className="character-preview-stage" role="img" aria-label={loadState === "ready" ? `${label}. ${labels.dragToTurn}` : label}>
    <div className={`character-preview-loading${loadState === "loading" ? " visible" : ""}`} aria-hidden="true"><span /></div>
    {!onStateChanged && loadState === "error" && fallbackImage && <img className="character-preview-fallback" src={fallbackImage} alt="" />}
    {!onStateChanged && loadState === "error" && !fallbackImage && <span className="character-preview-error">3D preview unavailable</span>}
    {!onStateChanged && loadState === "ready" && <span className="character-preview-hint" aria-hidden="true">{labels.dragToTurn}</span>}
  </div>;
}
