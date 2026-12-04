import { useEffect, useMemo, useState } from "react";
import { PROP_SETS } from "@gammyverse/shared";
import { ROOM_PROP_CATALOG, type RoomLayoutProp } from "@gammyverse/shared";
import { preloadRoomPropAsset } from "../assets/loaders";
import { roomPropAssetPaths } from "../assets/roomPropPaths";
import { hasGeneratedArt } from "../assets/generatedArt";
import { classifyModifyProp, MODIFY_PROPS_CATEGORIES, MODIFY_PROPS_SECTIONS } from "./modifyPropsCategories";
import { PropInteractionEditor } from "./social/PropInteractionPanel";
import { PropThumbnail } from "./PropThumbnail";
import "./ModifyPropsEditor.css";

export type ModifyPropsCatalogItem = (typeof ROOM_PROP_CATALOG)[number];
let catalogAssetPreloadTimer: ReturnType<typeof setTimeout> | undefined;
function preloadCatalogAsset(item: ModifyPropsCatalogItem) {
  if (item.geometry || item.vehicleId) return;
  void preloadRoomPropAsset(roomPropAssetPaths(item)).catch((error: unknown) => {
    console.warn(`Could not preload prop ${item.asset}.`, error);
  });
}
function scheduleCatalogAssetPreload(item: ModifyPropsCatalogItem) {
  if (catalogAssetPreloadTimer) clearTimeout(catalogAssetPreloadTimer);
  catalogAssetPreloadTimer = setTimeout(() => preloadCatalogAsset(item), 160);
}

export type ModifyPropsEditorProps = {
  open: boolean;
  officeName?: string;
  dimension: { width: number; depth: number; gridSize?: number };
  props: RoomLayoutProp[];
  catalog?: readonly ModifyPropsCatalogItem[];
  selectedPropId?: string | null;
  placingAsset?: string | null;
  error?: string | null;
  onDraftChange?: (props: RoomLayoutProp[]) => void;
  onRequestPlacement?: (asset: string | null) => void;
  onSelectProp?: (propId: string | null) => void;
  onRotateProp?: (propId: string) => void;
  /** Copies the selected prop to the nearest free spot (also Cmd/Ctrl+D). */
  onDuplicateProp?: (propId: string) => void;
  /** Copies the selected prop `count` times in a row towards (dirX, dirZ), stopping at walls, doors and props. */
  onRowProp?: (propId: string, count: number, dirX: number, dirZ: number) => void;
  /** Places a ready-made set around your character. */
  onPlaceSet?: (setId: string, quarter: number) => void;
  /** Props Shift-clicked beside the selected one, and actions on the whole selection. */
  extraSelectedCount?: number;
  onRotateSelection?: () => void;
  onDeleteSelection?: () => void;
  onSave: (props: RoomLayoutProp[]) => void | Promise<void>;
  onCancel: () => void;
};

/** The real 3D map remains the editing surface; this panel only lists props. */
export function ModifyPropsEditor({ open, officeName, dimension, props, catalog = ROOM_PROP_CATALOG, selectedPropId, placingAsset, error, onDraftChange, onRequestPlacement, onSelectProp, onRotateProp, onDuplicateProp, onRowProp, onPlaceSet, extraSelectedCount = 0, onRotateSelection, onDeleteSelection, onSave, onCancel }: ModifyPropsEditorProps) {
  const [draft, setDraft] = useState<RoomLayoutProp[]>(props);
  const [query, setQuery] = useState("");
  const [rowCount, setRowCount] = useState(5);
  const [setQuarter, setSetQuarter] = useState(0);
  const [section, setSection] = useState<(typeof MODIFY_PROPS_SECTIONS)[number]>("Objects");
  const [category, setCategory] = useState("All");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(props);
    setQuery("");
    setSection("Objects");
    setCategory("All");
  }, [open]);
  useEffect(() => { if (open) onDraftChange?.(draft); }, [draft, onDraftChange, open]);
  useEffect(() => { if (open) setDraft(props); }, [open, props]);

  const categories = useMemo(() => section === "Objects" ? ["All", ...MODIFY_PROPS_CATEGORIES] : ["All"], [section]);
  const filteredCatalog = useMemo(() => catalog.filter((item) => {
    if (item.editorRole === "map-component" || item.editorRole === "building-prefab") return false;
    if (item.editorRole === "building-component" || !hasGeneratedArt(item)) return false;
    const categoryMatch = category === "All" || classifyModifyProp(item) === category;
    return categoryMatch && `${item.label} ${item.asset}`.toLowerCase().includes(query.trim().toLowerCase());
  }), [catalog, category, query, section]);

  if (!open) return null;
  const save = async () => {
    setSaving(true);
    try { await onSave(draft); } catch { /* The parent displays the save error. */ } finally { setSaving(false); }
  };
  const selectedDefinition = selectedPropId ? catalog.find((item) => item.asset === draft.find((prop) => prop.id === selectedPropId)?.asset) : undefined;

  return <div className="modify-props-backdrop" role="presentation">
    <section className="modify-props-editor" role="dialog" aria-modal="true" aria-labelledby="modify-props-title">
      <header className="modify-props-header">
        <div><span className="modify-props-eyebrow">OFFICE PROPS · {dimension.width} × {dimension.depth} m</span><h2 id="modify-props-title">Modify props</h2><p>{officeName ? `${officeName} · ` : ""}Draft changes stay private until saved.</p></div>
        <button className="modify-props-icon-button" aria-label="Close editor" onClick={onCancel}>×</button>
      </header>
      <div className="modify-props-body">
        <aside className="modify-props-library">
          <div className="modify-props-library-heading"><strong>{section}</strong><span>{draft.length} placed · {filteredCatalog.length} items</span></div>
          <input aria-label="Search props" className="modify-props-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search props" />
          <div className="modify-props-sections" aria-label="Prop type">{MODIFY_PROPS_SECTIONS.map((item) => <button type="button" key={item} className={section === item ? "is-active" : ""} onClick={() => { setSection(item); setCategory("All"); }}>{item}</button>)}</div>
          <div className="modify-props-categories" aria-label="Prop categories">{categories.map((item) => <button type="button" key={item} className={category === item ? "is-active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div>
          <p className="modify-props-list-hint">Pick a prop and click the map to place it. Click a placed prop to select it (Shift-click adds more).</p>
          {selectedDefinition && <section className="modify-props-tools" aria-label="Selected prop">
            <div className="modify-props-tools-title"><strong>{selectedDefinition.label}</strong>{extraSelectedCount > 0 && <span>+{extraSelectedCount} more selected</span>}</div>
            <div className="modify-props-tools-row">
              {extraSelectedCount > 0
                ? <>{onRotateSelection && <button type="button" onClick={onRotateSelection}>Rotate all</button>}{onDeleteSelection && <button type="button" onClick={onDeleteSelection}>Delete all</button>}</>
                : <>{onRotateProp && <button type="button" onClick={() => onRotateProp(selectedPropId!)}>Rotate</button>}{onDuplicateProp && <button type="button" title="Cmd/Ctrl+D" onClick={() => onDuplicateProp(selectedPropId!)}>Duplicate</button>}</>}
            </div>
            {onRowProp && extraSelectedCount === 0 && <div className="modify-props-tools-row"><span>Row of</span>
              <input type="number" min={1} max={30} value={rowCount} aria-label="Copies in the row" onChange={(event) => setRowCount(Math.max(1, Math.min(30, Number(event.target.value) || 1)))} />
              {([["→", 1, 0], ["↓", 0, 1], ["←", -1, 0], ["↑", 0, -1]] as const).map(([label, dx, dz]) => <button key={label} type="button" aria-label={`Row ${label}`} onClick={() => onRowProp(selectedPropId!, rowCount, dx, dz)}>{label}</button>)}</div>}
          </section>}
          {onPlaceSet && <details className="modify-props-sets"><summary>Ready-made sets <span>placed where you stand</span></summary>
            <div className="modify-props-tools-row">
              <button type="button" title="Turn the set before placing it" onClick={() => setSetQuarter((q) => (q + 1) % 4)}>Turn {setQuarter * 90}°</button>
              {PROP_SETS.map((set) => <button key={set.id} type="button" onClick={() => onPlaceSet(set.id, setQuarter)}>{set.label}</button>)}
            </div>
          </details>}
          {draft.filter(prop => prop.id === selectedPropId).map(prop => <PropInteractionEditor key={prop.id} prop={prop} onChange={interaction => setDraft(current => current.map(item => item.id === prop.id ? { ...item, interaction } : item))} />)}
          <div className="modify-props-catalog">{filteredCatalog.map((item) => <button type="button" key={item.asset} aria-label={item.label} title={item.label} className={`modify-props-catalog-card ${placingAsset === item.asset ? "is-selected" : ""}`} onMouseEnter={() => scheduleCatalogAssetPreload(item)} onFocus={() => preloadCatalogAsset(item)} onClick={() => { if (!item.geometry && !item.vehicleId) void preloadRoomPropAsset(roomPropAssetPaths(item)).catch(() => undefined); onSelectProp?.(null); onRequestPlacement?.(item.asset); }}>
            <span className="modify-props-thumb"><PropThumbnail item={item} preview={item.preview} /></span><span className="modify-props-card-label">{item.label}</span>
          </button>)}</div>
        </aside>
      </div>
      <footer className="modify-props-footer"><span role={error ? "alert" : undefined} className={error ? "modify-props-error" : ""}>{error ?? "Changes are local until saved."}</span><div><button className="modify-props-secondary" onClick={onCancel} disabled={saving}>Cancel</button><button className="modify-props-primary" onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : "Save props"}</button></div></footer>
    </section>
  </div>;
}
