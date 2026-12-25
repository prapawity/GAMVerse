export type EditorView = { view: "2d" | "3d"; /** The person was in 2D and goes back there when the editor closes. */ returnTo2d: boolean };

/** The tools of the map editor work in 3D only. A person who looks from above is taken there and brought back afterwards. */
export function editorView(editing: boolean, now: EditorView): EditorView {
  if (editing) return now.view === "2d" ? { view: "3d", returnTo2d: true } : now;
  return now.returnTo2d ? { view: "2d", returnTo2d: false } : now;
}
