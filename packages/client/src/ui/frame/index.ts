/** The frame of the office. Whoever connects it gives a FrameStore, the wishes and the views; see it in every state: frame.html. */
import "./frame.css";
export { OfficeFrame } from "./OfficeFrame";
export { FrameStore } from "./frameStore";
export type * from "./frameState";
export type { Drafts } from "./frameContext";
export type { AccountTool, FrameViews, FrameWishes, OfficeTool, OtherTool } from "./frameWishes";
export { sightOf, type MapPoint, type MapSight, type PixelBox } from "./freePart";
