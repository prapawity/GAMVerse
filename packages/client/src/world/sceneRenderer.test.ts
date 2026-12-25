import assert from "node:assert/strict";
import { test } from "node:test";
import type { DataArrayTexture, WebGLRenderer } from "three";
import { WebGLProperties } from "three/src/renderers/webgl/WebGLProperties.js";
import { WebGLTextures } from "three/src/renderers/webgl/WebGLTextures.js";
import { boxModelGeometry, boxModelMaterial } from "../assets/boxModels/boxModels";
import { createSceneRenderer, releaseSceneRenderer } from "./sceneRenderer";

const QUALITY = { pixelRatio: 1, shadows: true };
const pictures = (): DataArrayTexture => {
  const shader = { uniforms: {} as Record<string, { value: DataArrayTexture }>, vertexShader: "", fragmentShader: "" };
  boxModelMaterial().onBeforeCompile(shader as never, null as never);
  return shader.uniforms.uArtTexture!.value;
};

/** Three's own texture code on a graphics card that only remembers which layers of the texture it was given. */
function recordingRenderer(calls: string[] = []) {
  const filled = new Set<number>();
  const gl = new Proxy({}, { get: (_, key: string) => (key === "createTexture" ? () => ({}) : /^[A-Z_0-9]+$/.test(key) ? key : () => undefined) });
  const state = {
    bindTexture() {}, activeTexture() {}, unbindTexture() {}, texStorage3D: () => filled.clear(),
    texSubImage3D: (...[, , , , first, , , depth]: number[]) => { for (let layer = first!; layer < first! + depth!; layer += 1) filled.add(layer); },
  };
  const Textures = WebGLTextures as unknown as new (...args: unknown[]) => { setTexture2DArray(texture: DataArrayTexture, slot: number): void };
  const textures = new Textures(gl, { has: () => false, get: () => null }, state, new (WebGLProperties as unknown as new () => object)(), { maxTextureSize: 16384, getMaxAnisotropy: () => 1 }, { convert: (value: unknown) => value }, { memory: { textures: 0 } });
  const draw = (texture: DataArrayTexture) => textures.setTexture2DArray(texture, 0);
  const renderer = { shadowMap: {}, setPixelRatio() {}, initTexture: draw, dispose: () => calls.push("dispose"), forceContextLoss: () => calls.push("give memory back") } as unknown as WebGLRenderer;
  return { filled, draw, renderer };
}

test("a second scene knows the models of the first one, also those that the first one never drew", () => {
  const first = recordingRenderer(), second = recordingRenderer();
  createSceneRenderer(QUALITY, () => first.renderer);
  for (const id of ["vx-building-tower-stone", "vx-building-office-stone"]) boxModelGeometry(id);
  first.draw(pictures());
  boxModelGeometry("vx-bed-single-teal");
  createSceneRenderer(QUALITY, () => second.renderer);
  boxModelGeometry("vx-sofa-two-teal");
  second.draw(pictures());
  const { data, depth, width, height } = pictures().image as { data: Uint8Array; depth: number; width: number; height: number }, layerBytes = width * height * 4;
  const used = Array.from({ length: depth }, (_, layer) => layer).filter((layer) => data.subarray(layer * layerBytes, (layer + 1) * layerBytes).some(Boolean));
  assert.ok(used.length > 1, "the models fill more than one layer");
  assert.deepEqual(used.filter((layer) => !second.filled.has(layer)), [], "layers that would be drawn black");
});

test("a finished scene gives its graphics memory back", () => {
  const calls: string[] = [];
  releaseSceneRenderer(recordingRenderer(calls).renderer);
  assert.deepEqual(calls, ["dispose", "give memory back"]);
});
