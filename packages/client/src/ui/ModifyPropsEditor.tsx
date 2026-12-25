import { useEffect, useMemo, useState } from "react";
import { PROP_SETS, type RoomLayoutProp } from "@gammyverse/shared";
import { ROOM_PROP_CATALOG } from "@gammyverse/shared";
import { preloadRoomPropAsset } from "../assets/loaders";
import { roomPropAssetPaths } from "../assets/roomPropPaths";
import { hasGeneratedArt } from "../assets/generatedArt";
import { classifyModifyProp, MODIFY_PROPS_CATEGORIES, MODIFY_PROPS_SECTIONS } from "./modifyPropsCategories";
import { PropInteractionEditor } from "./social/PropInteractionPanel";
import { PropThumbnail } from "./PropThumbnail";
import { SaveMessage, UndoButtons } from "./editing/EditorQuestions";
import { EDITOR_WORDS } from "./editing/editorWords";
import type { Editor } from "./editing/useEditor";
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
  officeName?: string;
  dimension: { width: number; depth: number; gridSize?: number };
  /** The unsaved furniture with undo, redo and saving (editing/editorSession.ts). This panel keeps no copy of its own. */
  editor: Editor<RoomLayoutProp[]>;
  catalog?: readonly ModifyPropsCatalogItem[];
  selectedPropId?: string | null;
  placingAsset?: string | null;
  placingSet?: { id: string; quarter: number } | null;
  /** Why the last thing could not be placed. */
  message?: string | null;
  hint?: string | null;
  onRequestPlacement(asset: string | null): void;
  onSelectProp(propId: string | null): void;
  /** Takes a ready-made set in hand; it is put down with a press on the floor. */
  onChooseSet(setId: string, quarter: number): void;
  onClose(): void;
};

/** The real 3D map remains the editing surface; this panel only lists props. */
export function ModifyPropsEditor({ officeName, dimension, editor, catalog = ROOM_PROP_CATALOG, selectedPropId, placingAsset, placingSet, message, hint, onRequestPlacement, onSelectProp, onChooseSet, onClose }: ModifyPropsEditorProps) {
  const draft = editor.value ?? [];
  const [query, setQuery] = useState("");
  const [setQuarter, setSetQuarter] = useState(0);
  const [section, setSection] = useState<(typeof MODIFY_PROPS_SECTIONS)[number]>("Objects");
  const [category, setCategory] = useState("All");
  const placing = Boolean(placingAsset || placingSet);
  useEffect(() => {
    if (!placing) return;
    const putAway = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); onRequestPlacement(null); } };
    window.addEventListener("keydown", putAway);
    return () => window.removeEventListener("keydown", putAway);
  }, [placing]);

  const categories = useMemo(() => section === "Objects" ? ["All", ...MODIFY_PROPS_CATEGORIES] : ["All"], [section]);
  const filteredCatalog = useMemo(() => catalog.filter((item) => {
    if (item.editorRole === "map-component" || item.editorRole === "building-prefab") return false;
    if (item.editorRole === "building-component" || !hasGeneratedArt(item)) return false;
    const categoryMatch = category === "All" || classifyModifyProp(item) === category;
    return categoryMatch && `${item.label} ${item.asset}`.toLowerCase().includes(query.trim().toLowerCase());
  }), [catalog, category, query, section]);

  return <div className="modify-props-backdrop" role="presentation">
    <section className="modify-props-editor" role="dialog" aria-modal="true" aria-labelledby="modify-props-title">
      <header className="modify-props-header">
        <div><span className="modify-props-eyebrow">OFFICE PROPS · {dimension.width} × {dimension.depth} m</span><h2 id="modify-props-title">Modify props</h2><p>{officeName ? `${officeName} · ` : ""}Draft changes stay private until saved.</p></div>
        <button className="modify-props-icon-button" aria-label="Close editor" onClick={onClose}>×</button>
      </header>
      <div className="modify-props-body">
        <aside className="modify-props-library">
          <div className="modify-props-library-heading"><strong>{section}</strong><span>{draft.length} placed · {filteredCatalog.length} items</span></div>
          <input aria-label="Search props" className="modify-props-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search props" />
          <div className="modify-props-sections" aria-label="Prop type">{MODIFY_PROPS_SECTIONS.map((item) => <button type="button" key={item} className={section === item ? "is-active" : ""} onClick={() => { setSection(item); setCategory("All"); }}>{item}</button>)}</div>
          <div className="modify-props-categories" aria-label="Prop categories">{categories.map((item) => <button type="button" key={item} className={category === item ? "is-active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div>
          <p className="modify-props-list-hint">Pick a prop and click the map to place it. Click a placed prop to select it (Shift-click adds more, Shift-drag on empty map selects a box).</p>
          <details className="modify-props-sets"><summary>Ready-made sets <span>press the floor to place</span></summary>
            <div className="modify-props-tools-row">
              <button type="button" title="Turn the set before placing it" onClick={() => { const next = (setQuarter + 1) % 4; setSetQuarter(next); if (placingSet) onChooseSet(placingSet.id, next); }}>Turn {setQuarter * 90}°</button>
              {PROP_SETS.map((set) => <button key={set.id} type="button" aria-pressed={placingSet?.id === set.id} onClick={() => { onSelectProp(null); onChooseSet(set.id, setQuarter); }}>{set.label}</button>)}
            </div>
          </details>
          {draft.filter(prop => prop.id === selectedPropId).map(prop => <PropInteractionEditor key={prop.id} prop={prop} onChange={interaction => editor.change(current => current.map(item => item.id === prop.id ? { ...item, interaction } : item), `interaction ${prop.id}`)} />)}
          <div className="modify-props-catalog">{filteredCatalog.map((item) => <button type="button" key={item.asset} aria-label={item.label} title={item.label} className={`modify-props-catalog-card ${placingAsset === item.asset ? "is-selected" : ""}`} onMouseEnter={() => scheduleCatalogAssetPreload(item)} onFocus={() => preloadCatalogAsset(item)} onClick={() => { if (!item.geometry && !item.vehicleId) void preloadRoomPropAsset(roomPropAssetPaths(item)).catch(() => undefined); onSelectProp(null); onRequestPlacement(item.asset); }}>
            <span className="modify-props-thumb"><PropThumbnail item={item} preview={item.preview} /></span><span className="modify-props-card-label">{item.label}</span>
          </button>)}</div>
        </aside>
      </div>
      <footer className="modify-props-footer"><SaveMessage editor={editor} extra={message} hint={hint} /><div><UndoButtons editor={editor} /><button className="modify-props-secondary" onClick={onClose} disabled={editor.saving}>Close</button><button className="modify-props-primary" onClick={() => void editor.save()} disabled={editor.saving || !editor.dirty}>{editor.saving ? EDITOR_WORDS.saving : EDITOR_WORDS.save.props}</button></div></footer>
    </section>
  </div>;
}
