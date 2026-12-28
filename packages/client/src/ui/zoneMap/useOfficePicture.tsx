import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import type { RoomLayout } from "@gammyverse/shared";
import { OfficePictures } from "../../world/map2d/officePicture";
import { paintOffice } from "../../world/map2d/paintOffice";

const Pictures = createContext<OfficePictures | null>(null);
const noPicture = () => null;
const noSubscription = () => () => {};

/** The stage lives across layout edits, map switches and opening/closing the whole map. */
export function OfficePictureProvider({ layout, children }: { layout: RoomLayout | null; children: ReactNode }) {
  const [pictures] = useState(() => new OfficePictures(paintOffice));
  useLayoutEffect(() => {
    const visibility = () => pictures.setHidden(document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => { document.removeEventListener("visibilitychange", visibility); pictures.dispose(); };
  }, [pictures]);
  useLayoutEffect(() => pictures.show(layout), [pictures, layout]);
  return <Pictures.Provider value={pictures}>{children}</Pictures.Provider>;
}

export function useOfficePicture(box: RefObject<Element | null>) {
  const source = useContext(Pictures);
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element || !source) return;
    // A narrow dock can hide the minimap with CSS without unmounting its button.
    setShown(element.getClientRects().length > 0);
    const observer = new ResizeObserver(([entry]) => setShown(entry.contentRect.width > 0 && entry.contentRect.height > 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, [source, box]);
  const pictures = shown ? source : null;
  return useSyncExternalStore(pictures?.subscribe ?? noSubscription, pictures?.read ?? noPicture, noPicture);
}
