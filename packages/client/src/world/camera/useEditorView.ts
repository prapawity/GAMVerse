import { useEffect, useRef, type RefObject } from "react";
import type { CameraState } from "./cameraState";
import { editorView } from "./editorView";

/** Takes a person who looks from above into 3D while the map editor is open, and back afterwards. */
export function useEditorView(editing: boolean, cameraStateRef: RefObject<CameraState>, setView: (view: "2d" | "3d") => void) {
  const returnTo2dRef = useRef(false);
  useEffect(() => {
    const { view } = cameraStateRef.current, next = editorView(editing, { view, returnTo2d: returnTo2dRef.current });
    returnTo2dRef.current = next.returnTo2d;
    if (next.view !== view) setView(next.view);
  }, [editing]);
}
