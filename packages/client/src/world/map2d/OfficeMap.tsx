import { SceneFrameLoop } from "../renderActivity/sceneFrameLoop";
import { useEffect, useRef, useState } from "react";
import { CAMPUS_WORLD } from "@gammyverse/shared";
import { clientRuntimeMetrics } from "../clientRuntimeMetrics";
import type { WorldView } from "../controls/useWorldView";
import type { ReadOfficeFrame } from "../officeFrame";
import { createRenderActivityController } from "../renderActivity/renderActivityController";
import { shouldSkipFrame } from "../renderActivity/renderActivityPolicy";
import { useWorldLabels } from "../worldLabels";
import { Map2dRenderer } from "./Map2dRenderer";
import { officeMapInput } from "./officeMapInput";
import { officeMapSound } from "./officeMapSound";
import { useMap2dPresentation } from "./useMap2dPresentation";
import type { Map2dPoint } from "./map2dProjection";
import { clampMap2dScale } from "./map2dProjection";
import { minimumMapScale, occupiedMapSize, usableViewport } from "../camera/zoomBounds";

const MAX_FRAME_S = 0.05;
const SILENT: ReadonlySet<string> = new Set();

export function OfficeMap({ view, readFrame }: { view: WorldView; readFrame: ReadOfficeFrame }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    labels = useWorldLabels();
  const [resting, setResting] = useState(false);
  const wakeMap = useRef<(() => void) | null>(null);
  useEffect(() => { wakeMap.current?.(); }, [view.isMap2d]);
  const { scene, current, cameraStateRef, dispatchCamera, findOnMap } = view;
  const { presentation } = useMap2dPresentation(view.cameraState.map2dScalePxPerM);
  useEffect(() => {
    const surface = canvas.current,
      host = surface?.parentElement;
    if (!surface || !host) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let center: Map2dPoint = { x: 0, z: 0 };
    const input = officeMapInput(view, (point) => {
      center = point;
    });
    const renderer = new Map2dRenderer(surface, input, scene.ready?.queueAvatarSnapshot);
    const sound = officeMapSound(() => current.current);
    let previous = performance.now(),
      renderedAtMs = 0;
    const draw = (nowMs: number) => {
      if (scene.ready?.queueAvatarSnapshot) renderer.enableSnapshots(scene.ready.queueAvatarSnapshot);
      const activity = controller.current();
      if (activity.mode === "paused" || cameraStateRef.current.view !== "2d") return;
      if (shouldSkipFrame(activity, nowMs, renderedAtMs)) return;
      renderedAtMs = nowMs;
      const started = performance.now();
      const deltaS = Math.min((nowMs - previous) / 1000, MAX_FRAME_S);
      previous = nowMs;
      const props = current.current,
        { players, localId, localPlayer, authoritativeLocal, sharedDomes, walking } = readFrame(props, started, reduced.matches);
      if (walking) dispatchCamera({ type: "walk-input" });
      if (localPlayer && cameraStateRef.current.arrival === "awaiting-avatar") dispatchCamera({ type: "avatar-ready" });
      sound.frame(localPlayer, nowMs, deltaS);
      const located = findOnMap(started);
      if (located) center = located.center;
      const widthPx = host.clientWidth,
        heightPx = host.clientHeight;
      const { width, depth } = props.roomLayout?.dimensions ?? CAMPUS_WORLD;
      const minimumScale = props.mapEditMode || props.buildMode ? 0 : minimumMapScale(occupiedMapSize(props.roomLayout, { width, depth }), usableViewport(widthPx, heightPx, props.freeBoxRef?.current));
      view.mapMinScaleRef.current = minimumScale;
      const scale = clampMap2dScale(cameraStateRef.current.map2dScalePxPerM, window.devicePixelRatio || 1, minimumScale);
      if (scale !== cameraStateRef.current.map2dScalePxPerM) dispatchCamera({ type: "map2d-scale", pxPerM: scale });
      const editProps = Boolean(props.buildMode && !props.mapEditMode);
      const chosen = props.selectedMapItemIds ?? [];
      center =
        renderer.frame({
          presentation,
          editing: !!props.mapEditMode || !!props.buildMode,
          editProps,
          currentPrivateZoneId: props.currentPrivateZoneId,
          lockedZoneIds: props.lockedZoneIds,
          placingAsset: editProps ? props.selectedAsset : null,
          previewSet: props.previewSet,
          selectedPropIds: props.selectedMapItemId ? [props.selectedMapItemId, ...chosen] : chosen,
          visible: true,
          following: cameraStateRef.current.following,
          view: "2d",
          layout: props.roomLayout,
          freeBox: props.freeBoxRef?.current ?? undefined,
          focusSessionIds: props.mapFocusSessionIdsRef?.current,
          widthM: width,
          depthM: depth,
          configVersion: props.propsConfigVersion ?? 0,
          projection: { center, pxPerM: scale, minPxPerM: minimumScale, widthPx, heightPx, dpr: window.devicePixelRatio || 1 },
          players,
          authoritativeLocal,
          localId,
          speaking: props.speakingUsernamesRef?.current ?? SILENT,
          decorations: [...view.locateDecorations.current, ...(props.map2dDecorationsRef?.current ?? [])],
          nowMs: started,
          deltaS,
          reduceMotion: reduced.matches,
          idleAnimationsEnabled: props.idleAnimationsEnabled ?? true,
          destination: props.travelDestination,
          proximityDomes: sharedDomes,
        }) ?? center;
      clientRuntimeMetrics.recordFrame(performance.now() - started, nowMs);
    };
    const controller = createRenderActivityController((decision) => {
      clientRuntimeMetrics.resetFrameSequence();
      setResting(decision.pauseReason === "idle");
      if (decision.mode === "paused") sound.silence();
      previous = performance.now();
      frameLoop.wake();
    });
    clientRuntimeMetrics.resetFrameSequence();
    const frameLoop = new SceneFrameLoop(() => cameraStateRef.current.view === "2d" && controller.current().mode !== "paused", draw);
    const wake = () => {
      previous = performance.now();
      if (cameraStateRef.current.view !== "2d") { sound.silence(); renderer.suspend(); }
      frameLoop.wake();
    };
    wakeMap.current = wake;
    wake();
    return () => {
      if (wakeMap.current === wake) wakeMap.current = null;
      frameLoop.dispose();
      controller.dispose();
      renderer.dispose();
      sound.dispose();
    };
  }, [current, presentation, readFrame, scene]);
  return (
    <div className="world-canvas" aria-label={labels.map}>
      <canvas ref={canvas} aria-label={labels.flatMap} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      {resting && (
        <div role="status" className="world-idle-paused">
          {labels.resting}
        </div>
      )}
    </div>
  );
}
