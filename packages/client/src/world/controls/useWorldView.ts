import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CAMERA } from "@gammyverse/shared";
import { cameraReducer, createCameraState, isBehindCharacterLocked, type CameraEvent } from "../camera/cameraState";
import { editOnMap, viewYawRad } from "../camera/viewHandoff";
import { applyCameraView } from "../camera/cameraView";
import { hasCameraMovement } from "../camera/cameraInput";
import { useEditorView } from "../camera/useEditorView";
import { useFirstPerson } from "../firstPerson/useFirstPerson";
import { throughOwnEyes } from "../firstPerson/turning";
import { locateMap2d } from "../map2d/map2dInput";
import type { Map2dDecoration } from "../map2d/map2dDynamicLayer";
import { MAP2D_SCREEN_YAW_RAD } from "../map2d/constants";
import { openingMapView, rememberMapView } from "../map2d/mapViewPreference";
import { registerMap2dShortcut } from "../map2d/map2dShortcut";
import { rememberWebglFailure, webglFailedInThisTab } from "../webglFailureSession";
import type { WorldProps } from "../worldProps";
import { NO_MAP_CONTROLS, zoomEvent, type OfficeMapControls, type MapViewName } from "./mapControls";
import { SceneRequest, type SceneProgress, type SceneTarget } from "./sceneRequest";
import { clampMap2dScale } from "../map2d/map2dProjection";
import { listenForScenePreload } from "./scenePreload";
import { beginSceneSwitch, cancelSceneSwitch, measureEditorPreparation, recordScenePhase } from "./sceneMetrics";

type Scene = typeof import("../WorldCanvas");
export type WorldView = ReturnType<typeof useWorldView>;

/** The map owns the view choice, even while the optional renderer is on the way. */
export function useWorldView(props: WorldProps, paintedScene: boolean) {
  const {
    activeRoomKey,
    cameraRoomKey = activeRoomKey,
    cameraYawRef,
    firstPersonViewRef,
    cameraBehindCharacterRef,
    map2dViewRef,
    controlsRef,
    onFirstPersonChange,
    onLookChange,
  } = props;
  const current = useRef(props);
  current.current = props;
  const [cameraState, setCameraState] = useState(() => createCameraState(activeRoomKey === "lobby", true, "2d"));
  const cameraStateRef = useRef(cameraState);
  const firstPersonState = useFirstPerson(firstPersonViewRef, (toy) => current.current.onWeaponEquip?.(toy), onFirstPersonChange);
  const firstPersonStateRef = useRef(firstPersonState);
  firstPersonStateRef.current = firstPersonState;
  const previousWorldKeyRef = useRef(activeRoomKey),
    previousRoomKeyRef = useRef(cameraRoomKey);
  const mapYawRef = useRef<number | null>(null),
    tppMaxDistanceMRef = useRef<number>(CAMERA.maxZoom);
  const mapMinScaleRef = useRef(0);
  const [webglUnavailable, setWebglUnavailable] = useState(webglFailedInThisTab);
  const [progress, setProgress] = useState<SceneProgress>(null);
  const publish = (next: typeof cameraState) => {
    if (map2dViewRef) map2dViewRef.current = next.view === "2d";
    cameraBehindCharacterRef.current = isBehindCharacterLocked(next);
    if (next === cameraStateRef.current) return;
    cameraStateRef.current = next;
    setCameraState(next);
  };
  const dispatchCamera = (event: CameraEvent) => publish(cameraReducer(cameraStateRef.current, event.type === "map2d-scale" ? { ...event, pxPerM: clampMap2dScale(event.pxPerM, window.devicePixelRatio || 1, mapMinScaleRef.current) } : event));
  const toggleCameraView = () => {
    const before = cameraStateRef.current;
    dispatchCamera({ type: "toggle-fpp" });
    if (before === cameraStateRef.current) return;
    const entering = cameraStateRef.current.mode === "fpp";
    const turned = throughOwnEyes(entering, cameraYawRef.current, mapYawRef.current);
    cameraYawRef.current = turned.yawRad;
    mapYawRef.current = turned.keptRad;
    firstPersonStateRef.current.setView(entering);
  };
  const apply = (view: MapViewName, reason: SceneTarget["reason"]) => {
    const next = view === "2d" ? "2d" : "3d";
    if (cameraStateRef.current.mode === "fpp" && view !== "eyes") toggleCameraView();
    cameraYawRef.current = viewYawRad(cameraStateRef.current.view, next, cameraYawRef.current);
    publish(
      applyCameraView(cameraStateRef.current, next, {
        exitFirstPerson: () => firstPersonStateRef.current.setView(false),
        persistView: (chosen) => rememberMapView(chosen, reason),
      }),
    );
    if (view === "eyes" && !current.current.buildMode && !current.current.mapEditMode) toggleCameraView();
  };
  const [scene] = useState(
    () =>
      new SceneRequest<Scene>(
        () => import("../WorldCanvas").then((module) => { recordScenePhase("code"); return module; }),
        setProgress,
        (_scene, target) => { recordScenePhase("handoff"); apply(target.view, target.reason); },
      ),
  );
  const show = (view: MapViewName, reason: SceneTarget["reason"] = "choice") => {
    if (view === "2d") {
      cancelSceneSwitch();
      scene.cancel();
      apply("2d", reason);
    } else if (!webglUnavailable) {
      beginSceneSwitch();
      scene.request({ view, reason });
    }
  };
  const lastLocate = useRef(0),
    locateDecorations = useRef<Map2dDecoration[]>([]);
  const findOnMap = (nowMs: number) => {
    const { locateRequestRef, playersRef } = current.current;
    const locate = locateRequestRef?.current;
    if (!locate || locate.requestId === lastLocate.current) return;
    const target = locate.center ?? (locate.sessionId ? playersRef.current.get(locate.sessionId) : undefined);
    if (cameraStateRef.current.view === "3d" && target) {
      show("2d", "locate");
      return;
    }
    lastLocate.current = locate.requestId;
    if (!target) return;
    scene.cancel();
    const located = locateMap2d(target, locate.sessionId ?? "", nowMs);
    dispatchCamera({ type: "manual-drag" });
    locateDecorations.current = [located.decoration];
    return located;
  };
  const unavailable = () => {
    rememberWebglFailure();
    setWebglUnavailable(true);
    show("2d", "unavailable");
  };
  const isMap2d = cameraState.view === "2d",
    behindMe = cameraState.following && cameraState.followFacing;
  const loading3d = !webglUnavailable && (progress === "loading" || (progress === null && !isMap2d && !paintedScene));
  useEffect(() => {
    onLookChange?.({ view: cameraState.view, behindMe, loading3d, has3d: !webglUnavailable });
  }, [cameraState.view, behindMe, loading3d, webglUnavailable, onLookChange]);

  useLayoutEffect(() => {
    cameraYawRef.current = MAP2D_SCREEN_YAW_RAD;
    publish(cameraStateRef.current);
    if (openingMapView() === "3d") show("3d", "opening");
    return () => { scene.detach(); cancelSceneSwitch(); };
  }, [scene]);
  useEffect(() => {
    if (webglUnavailable) return;
    return listenForScenePreload(window, () => scene.preload());
  }, [scene, webglUnavailable]);
  useLayoutEffect(() => {
    if (!controlsRef) return;
    const controls: OfficeMapControls = {
      async prepareEditor() {
        if (webglUnavailable) return false;
        if (cameraStateRef.current.view === "3d") return true;
        if (!(await measureEditorPreparation(() => scene.prepareEditor()))) return false;
        if (!scene.ready?.supportsScene()) {
          unavailable();
          return false;
        }
        return true;
      },
      show: (view) => show(view),
      openToys() {
        // Inventory belongs to the existing first-person view.
        if (cameraStateRef.current.mode !== "fpp" || current.current.buildMode || current.current.mapEditMode || current.current.appPaused) return;
        firstPersonStateRef.current.setToyBox(true);
      },
      zoom(step) {
        if (cameraStateRef.current.mode === "fpp") {
          firstPersonStateRef.current.zoomBy(step);
          return;
        }
        const event = zoomEvent(cameraStateRef.current, step, tppMaxDistanceMRef.current, window.devicePixelRatio || 1);
        if (event) dispatchCamera(event);
      },
      backToMe: () => dispatchCamera({ type: "focus-character" }),
      stayBehindMe: (locked) => dispatchCamera({ type: "set-camera-lock", locked }),
    };
    controlsRef.current = controls;
    return () => {
      if (controlsRef.current === controls) controlsRef.current = NO_MAP_CONTROLS;
    };
  }, [controlsRef, webglUnavailable, scene]);
  useEffect(
    () =>
      registerMap2dShortcut(window, {
        state: () => ({
          paused: !!current.current.appPaused,
          buildMode: !!current.current.buildMode,
          mapEditMode: !!current.current.mapEditMode,
        }),
        toggle: () => show(scene.target || cameraStateRef.current.view === "3d" ? "2d" : "3d"),
      }),
    [scene, webglUnavailable],
  );

  const editingMap = !!props.mapEditMode;
  useEditorView(editingMap, cameraStateRef, (view) => show(view, "editor"));
  useEffect(() => {
    if (!editingMap && scene.target?.reason === "editor") scene.cancel();
    if (editingMap || props.buildMode) {
      cameraYawRef.current = MAP2D_SCREEN_YAW_RAD;
      firstPersonStateRef.current.setView(false);
    }
    const edit = editOnMap(cameraStateRef.current, editingMap || !!props.buildMode);
    if (edit) dispatchCamera(edit);
  }, [editingMap, props.buildMode]);
  useEffect(() => {
    if (previousRoomKeyRef.current === cameraRoomKey && previousWorldKeyRef.current === activeRoomKey) return;
    const worldChanged = previousWorldKeyRef.current !== activeRoomKey;
    previousRoomKeyRef.current = cameraRoomKey;
    previousWorldKeyRef.current = activeRoomKey;
    const held = current.current.heldKeysRef?.current;
    dispatchCamera({
      type: "room-change",
      campus: activeRoomKey === "lobby",
      alignBehind: !held || !hasCameraMovement(held),
      preserveFraming: !worldChanged,
    });
    if (worldChanged) firstPersonStateRef.current.setView(false);
  }, [activeRoomKey, cameraRoomKey]);

  return {
    scene,
    progress,
    findOnMap,
    locateDecorations,
    webglUnavailable,
    unavailable,
    show,
    isMap2d,
    current,
    cameraStateRef,
    cameraState,
    dispatchCamera,
    toggleCameraView,
    firstPersonState,
    firstPersonStateRef,
    tppMaxDistanceMRef,
    mapMinScaleRef,
    previousWorldKeyRef,
  };
}
