import { canOfferSceneReload } from "./controls/sceneRequest";
import { SceneNotice } from "./controls/sceneNotice";
import { useCallback, useEffect, useRef, useState } from "react";
import { listenForOfficeKeys } from "./controls/officeKeys";
import { useWorldView } from "./controls/useWorldView";
import { OfficeMap } from "./map2d/OfficeMap";
import { createOfficeFrame } from "./officeFrame";
import type { NearbyVehicle } from "./vehicles/vehicleLocations";
import { retryWebglAfterReload } from "./webglFailureSession";
import { useWorldLabels } from "./worldLabels";
import type { WorldProps } from "./worldProps";

/** Nothing on the default path initializes WebGL. The office stays connected as renderers change. */
export function OfficeWorld(props: WorldProps) {
  const [paintedScene, setPaintedScene] = useState(false);
  const view = useWorldView(props, paintedScene),
    labels = useWorldLabels();
  const { scene, current, progress, webglUnavailable } = view;
  const [hint, setHint] = useState<"drive" | "getOut" | null>(null);
  const nearby = useRef<NearbyVehicle | null>(null);
  const [readFrame] = useState(() =>
    createOfficeFrame((driving, vehicle) => {
      nearby.current = vehicle;
      setHint(driving ? "getOut" : vehicle ? "drive" : null);
    }),
  );
  useEffect(
    () =>
      listenForOfficeKeys(
        window,
        () => current.current,
        () => nearby.current,
      ),
    [current],
  );
  const Scene = scene.ready?.WorldCanvas, { SceneRecovery } = props;
  const visitedScene = useRef(false);
  if (Scene && !view.isMap2d && !webglUnavailable) visitedScene.current = true;
  const onSceneReady = useCallback(() => setPaintedScene(true), []);
  const stay = () => view.show("2d");
  const allowReload = canOfferSceneReload(props);
  return (
    <>
      {Scene && visitedScene.current && !webglUnavailable && <div hidden={view.isMap2d} inert={view.isMap2d}><Scene {...props} view={view} readFrame={readFrame} onSceneReady={onSceneReady} /></div>}
      <div hidden={!view.isMap2d && paintedScene} inert={!view.isMap2d}><OfficeMap view={view} readFrame={readFrame} /></div>
      {webglUnavailable && (
        <SceneNotice>
          <span role="status">{labels.only2d}</span>
          {allowReload && (
            <button type="button" onClick={retryWebglAfterReload}>
              {labels.try3d}
            </button>
          )}
        </SceneNotice>
      )}
      {progress === "failed" && (
        <SceneNotice>
          <span role="alert">{labels.failed3d}</span>
          <button type="button" onClick={stay}>{labels.stay2d}</button>
          <button type="button" onClick={() => scene.retry()}>{labels.retry}</button>
          {SceneRecovery && allowReload && <SceneRecovery retryFailed={scene.retryFailed} stay={stay} />}
        </SceneNotice>
      )}
      {hint && (
        <div role="status" aria-live="polite" className="world-vehicle-hint k-card">
          {labels[hint]}
          <kbd>E</kbd>
        </div>
      )}
    </>
  );
}
