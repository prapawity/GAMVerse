import { useEffect, useState } from "react";
import type { ROOM_PROP_CATALOG } from "@gammyverse/shared";
import { boxModelThumbnailUrl } from "../world/map2d/boxModelThumbnail";

type CatalogItem = (typeof ROOM_PROP_CATALOG)[number];
type Props = { item: CatalogItem; preview?: string };

/** Catalog cards draw the prop's own voxel model into a small image (no WebGL); geometry props use their SVG preview. */
export function PropThumbnail({ item, preview }: Props) {
  const modelPreview = boxModelThumbnailUrl(item.asset);
  const first = modelPreview ?? preview;
  const [source, setSource] = useState(first);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSource(first);
    setFailed(false);
  }, [first]);

  if (failed || !source) return <span className="modify-props-thumbnail-loading" aria-hidden="true">▧</span>;
  return <img
    src={source}
    className={source === modelPreview ? "is-box-model" : undefined}
    alt=""
    loading="lazy"
    onError={() => {
      if (preview && source !== preview) setSource(preview);
      else setFailed(true);
    }}
  />;
}
