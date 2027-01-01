import { kartVisiblePeople } from "../activities/kartPeople";
import { drawMap2dKart } from "./map2dKart";
import { Map2dEnvironment } from "./map2dEnvironment";
import { drawMap2dFootball } from "./map2dFootball";
import { drawMap2dGolf } from "./map2dGolf";
import { drawMap2dBadminton } from "./map2dBadminton";
import { doublePressTravel } from "../controls/doublePressTravel";
import { personSettings } from "../../settings/browserSettings";
import type { Offset, FreeBox } from "../controls/freeMiddle";
import { Map2dFollowFraming } from "./map2dFollowFraming";
import { nameScale } from "../people/personTag";
import { spaceStarTile } from "../spaceBackdrop";
import { propAnimationTick, setMap2dPropAnimationTick } from "./map2dPropAnimation";
import { map2dPresentationForScale, type Map2dPresentation } from "./map2dPresentation";
import { placeMap2dRoomSigns } from "./map2dRoomLabels";
import { placeVillageSigns } from "./map2dVillageSigns";
import { groundHeight, ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import {
  MAP2D_COLORS,
} from "./constants";
import { Map2dPlayerFrames } from "./map2dPlayerFrames";
import { Map2dFrameChanges, spriteRedrawDue, writeMap2dFollowProjection } from "./map2dFrameChanges";
import {
  drawMap2dDynamic,
  drawMap2dInteraction,
  drawMap2dDestination,
  type Map2dDecoration,
  type Map2dPlayer,
} from "./map2dDynamicLayer";
import { isMap2dDrag, pickMap2dPlayer } from "./map2dInput";
import { Map2dStaticLayer } from "./map2dStaticLayer";
import { Map2dDetailTiles } from "./map2dDetailTiles";
import { Map2dSceneCache, onWholePixels } from "./map2dSceneCache";
import { pictureBases } from "./mapPictureBase";
import { Map2dGround } from "./map2dGround";
import { AvatarPortraits } from "./avatarPortraits";
import { PetCompanions } from "../pets/petCompanion";
import { updateMap2dPets } from "./map2dPetDrawing";
import {
  centerAfterZoom,
  clampMap2dScale,
  map2dWheelScale,
  screenToGround,
  worldToScreen,
  type Map2dPoint,
  type Map2dProjection,
  type ScreenPoint,
} from "./map2dProjection";
import type { DomeEntry } from "../proximityGroupShape";
import { proximityDomeRooms } from "../proximityDomeRooms";
import { drawMap2dProximityDomes } from "./map2dProximityDome";
import { drawMap2dSceneOverlay } from "./map2dSceneOverlay";
import { personOnScreen } from "./map2dVisiblePeople";
import { MARKER, strokeMarker } from "./map2dMarkers";
import { Map2dZoomRest } from "./map2dZoomRest";
import { map2dRestingPlayers } from "./map2dRestingPlayers";
import type { PreviewSet } from "../setPreview";
import { beginMap2dPropMove, drawMap2dPlacementGhost, drawMap2dSelectedProps, drawMap2dSetGhost, map2dPropMoveTarget, pickMap2dProp, type Map2dPropMove } from "./map2dPropEditing";
import { placementFeedback, type PlacementFeedback } from "../placementFeedback";
import { isMarqueeDrag, propsInScreenBox, screenBox } from "../propMarquee";
import { beginMap2dSpriteFrame, endMap2dSpriteFrame } from "./spriteCanvas";
import { artRedrawDue, beginArtFrame, endArtFrame, prepareArt } from "./artSprites";
import { spritesOfMap } from "./map2dPropDrawing";
import { treesBeyond } from "./treesBeyond";
import { drawCityBackdrop } from "../city/cityBackdrop2d";
import { Map2dCreatureFrames } from "./creatureFrames";

const MARQUEE_FILL = "rgba(255, 255, 255, 0.12)", MARQUEE_LINE_WIDTH_PX = 2;
export interface Map2dListener {
  pan(center: Map2dPoint): void;
  zoom(pxPerM: number): void;
  zoomOverview(deltaYPx: number): void;
  walk(destination: Map2dPoint): void;
  selectPlayer(sessionId: string, screenX: number, screenY: number): void;
  /** Props editor: a click places the armed prop or selects the prop under the pointer, `picked`. */
  editClick?(point: Map2dPoint, picked: string | null, additive: boolean, client: { x: number; y: number }): void;
  /** Props editor: a placed prop was dragged to a new centre. */
  editMove?(propId: string, point: Map2dPoint, client: { x: number; y: number }): void;
  /** Props editor: Shift-drag on empty map boxed these props (added to the selection). */
  editSelectBox?(propIds: readonly string[]): void;
}
export type Map2dFrame = {
  golfAim?: import("../activities/golfVisual").GolfAim | null;
  activityStates?: readonly import("@gammyverse/shared").ActivitySnapshot[];
  activityNowMs?: number;
  presentation?: Map2dPresentation;
  editing?: boolean;
  editProps?: boolean;
  currentPrivateZoneId?: string | null;
  lockedZoneIds?: readonly string[];
  /** Props editor: the catalog prop armed for placement, and the current selection. */
  placingAsset?: string | null;
  /** A ready-made set in hand; it takes the place of the single prop under the pointer. */
  previewSet?: PreviewSet;
  selectedPropIds?: readonly string[];
  visible: boolean;
  view: "2d" | "3d";
  layout: RoomLayout | null;
  widthM: number;
  depthM: number;
  configVersion: number;
  projection: Map2dProjection;
  players: ReadonlyMap<string, Map2dPlayer>;
  localId: string | null;
  authoritativeLocal?: { x: number; z: number; rotation: number };
  speaking: ReadonlySet<string>;
  decorations: readonly Map2dDecoration[];
  nowMs: number;
  idleAnimationsEnabled?: boolean;
  reduceMotion?: boolean;
  deltaS: number;
  destination?: Map2dPoint | null;
  proximityDomes?: readonly DomeEntry[];
  following?: boolean;
  /** Where the followed person stands, from the middle of the map (px): the middle of what no panel covers. */
  aside?: Offset;
  freeBox?: FreeBox;
  focusSessionIds?: readonly string[];
};
export class Map2dRenderer {
  private readonly environment = new Map2dEnvironment();
  private readonly followFraming = new Map2dFollowFraming();
  private readonly framingContext = () => this.canvas.getContext("2d");
  readonly staticLayer = new Map2dStaticLayer();
  private readonly overviewLayer = new Map2dStaticLayer();
  private readonly detailTiles = new Map2dDetailTiles();
  private readonly ground = new Map2dGround();
  private readonly scene = new Map2dSceneCache();
  private detailTilesPending = false;
  private readonly portraits: AvatarPortraits;
  private readonly pets = new PetCompanions();
  private state: Map2dFrame | null = null;
  private readonly playerFrames = new Map2dPlayerFrames();
  private readonly creatureFrames = new Map2dCreatureFrames();
  private names: ReturnType<typeof drawMap2dDynamic> = [];
  private readonly changes = new Map2dFrameChanges();
  private previousEditing = false;
  private signLanguage = personSettings.shown().language;
  private doorAnimationFrame = 0;
  private lastSpriteAnimationDrawMs = Number.NEGATIVE_INFINITY;
  private heightSource: RoomLayout | null = null;
  private staticLayoutSource: RoomLayout | null | undefined;
  private staticVehicleIds = "";
  private staticLayout: RoomLayout | null = null;
  /** Everything that stands still, also beyond the border of the map. */
  private scenery: readonly RoomLayoutProp[] = [];
  private readonly zoomRest = new Map2dZoomRest();
  private zooming = false;
  /** Where the wheel zoomed last, until the zoom has come to rest or the map is dragged. */
  private zoomedAt: ScreenPoint | null = null;
  private readonly projection: Map2dProjection = { center: { x: 0, z: 0 }, pxPerM: 0, widthPx: 0, heightPx: 0, dpr: 1 };
  private pointer: {
    id: number;
    button: number;
    start: ScreenPoint;
    previous: ScreenPoint;
    dragged: boolean;
    /** Props editor: dragging a placed prop instead of panning the map. */
    moveProp?: Map2dPropMove | null;
    /** Props editor: Shift-drag on empty map draws a selection box (current corner, screen px). */
    marquee?: ScreenPoint | null;
  } | null = null;
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly listener: Map2dListener,
    snapshot?: ConstructorParameters<typeof AvatarPortraits>[0],
  ) {
    this.portraits = new AvatarPortraits(snapshot);
    canvas.tabIndex = 0;
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", this.pointerDown);
    canvas.addEventListener("pointermove", this.pointerMove);
    canvas.addEventListener("pointerleave", this.pointerLeave);
    canvas.addEventListener("pointerup", this.pointerUp);
    canvas.addEventListener("pointercancel", this.pointerCancel);
    canvas.addEventListener("lostpointercapture", this.pointerCancel);
    canvas.addEventListener("wheel", this.wheel, { passive: false });
    canvas.addEventListener("contextmenu", this.contextMenu);
  }
  private point(event: PointerEvent | WheelEvent): ScreenPoint {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  private readonly pointerDown = (event: PointerEvent): void => {
    if ((event.button !== 0 && event.button !== 2) || this.pointer || !this.state?.visible) return;
    if (event.button === 2) event.preventDefault();
    this.zoomedAt = null;
    this.canvas.focus();
    this.canvas.setPointerCapture(event.pointerId);
    const point = this.point(event);
    this.pointer = {
      id: event.pointerId,
      button: event.button,
      start: point,
      previous: point,
      dragged: false,
      moveProp: null,
      marquee: null,
    };
    if (event.button === 0 && this.state.editProps && !this.state.placingAsset) {
      const move = beginMap2dPropMove(this.state.layout?.props ?? [], this.projection, point);
      // Shift-click on a prop adds it to the selection; Shift-drag on empty map boxes props, as in 3D.
      if (!event.shiftKey) this.pointer.moveProp = move;
      else if (!move) this.pointer.marquee = point;
      this.changes.invalidate();
    }
  };
  private hoverWorld: Map2dPoint | null = null;
  private ghostFeedback: { key: string; layout: RoomLayout; feedback: PlacementFeedback } | null = null;
  private readonly pointerMove = (event: PointerEvent): void => {
    const pointer = this.pointer;
    const state = this.state;
    if (state?.visible && state.editProps) {
      this.hoverWorld = screenToGround(this.projection, this.point(event));
      this.changes.invalidate();
    }
    if (!pointer || pointer.id !== event.pointerId || !state?.visible) return;
    const point = this.point(event);
    if (!pointer.dragged && isMap2dDrag(pointer.start, point)) {
      pointer.dragged = true;
      if (!state.editProps) this.canvas.style.cursor = "grabbing";
    }
    if (pointer.marquee) {
      pointer.marquee = point;
      pointer.previous = point;
      return;
    }
    if (pointer.moveProp) {
      if (pointer.dragged) pointer.moveProp.target = map2dPropMoveTarget(pointer.moveProp, this.projection, point);
      pointer.previous = point;
      return;
    }
    if (pointer.dragged)
      this.listener.pan({
        x:
          this.projection.center.x -
          (point.x - pointer.previous.x) / this.projection.pxPerM,
        z:
          this.projection.center.z -
          (point.y - pointer.previous.y) / this.projection.pxPerM,
      });
    pointer.previous = point;
  };
  private readonly pointerLeave = (): void => {
    if (!this.pointer && this.hoverWorld) {
      this.hoverWorld = null;
      this.changes.invalidate();
    }
  };
  private readonly travelPress = doublePressTravel();
  private readonly pointerUp = (event: PointerEvent): void => {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    this.pointer = null;
    if (this.state?.editProps) this.changes.invalidate();
    this.canvas.style.cursor = "";
    if (pointer.button !== 0 || pointer.dragged || this.state?.editProps) this.travelPress.reset();
    if (pointer.button !== 0) return;
    const state = this.state;
    const point = this.point(event);
    if (pointer.marquee && state?.visible) {
      const box = screenBox(pointer.start, point);
      if (isMarqueeDrag(box)) this.listener.editSelectBox?.(propsInScreenBox(state.layout?.props ?? [], box, (prop) => worldToScreen(this.projection, prop)));
      else this.listener.editClick?.(screenToGround(this.projection, point), this.propAt(point), true, { x: event.clientX, y: event.clientY });
      return;
    }
    if (pointer.moveProp?.target && state?.visible) {
      this.listener.editMove?.(pointer.moveProp.id, pointer.moveProp.target, { x: event.clientX, y: event.clientY });
      return;
    }
    if (pointer.dragged || isMap2dDrag(pointer.start, point) || !state?.visible) return this.travelPress.reset();
    if (state.editProps) {
      this.listener.editClick?.(screenToGround(this.projection, point), this.propAt(point), event.shiftKey, { x: event.clientX, y: event.clientY });
      return;
    }
    const renderedPlayers = map2dRestingPlayers(this.playerFrames.players, state.layout?.props ?? []);
    const playerId = pickMap2dPlayer(
      this.projection,
      renderedPlayers,
      point,
      this.names,
    );
    if (playerId) {
      this.travelPress.reset();
      this.listener.selectPlayer(playerId, event.clientX, event.clientY);
      return;
    }
    const world = screenToGround(this.projection, point);
    if (
      Math.abs(world.x) <= state.widthM / 2 &&
      Math.abs(world.z) <= state.depthM / 2 && this.travelPress.accept(event)
    )
      this.listener.walk(world);
  };
  private readonly contextMenu = (event: MouseEvent): void => { event.preventDefault(); };
  private readonly pointerCancel = (event: PointerEvent): void => {
    if (this.pointer?.id === event.pointerId) {
      this.pointer = null;
      this.canvas.style.cursor = "";
      this.travelPress.reset();
      this.hoverWorld = null;
      this.changes.invalidate();
    }
  };
  private readonly wheel = (event: WheelEvent): void => {
    const state = this.state;
    if (!state?.visible) return;
    event.preventDefault();
    if (state.view === "3d") {
      this.listener.zoomOverview(event.deltaY);
      return;
    }
    const point = this.point(event), scale = map2dWheelScale(this.projection, event.deltaY, event.ctrlKey), center = centerAfterZoom(this.projection, point, scale);
    if (scale === this.projection.pxPerM) return;
    this.zoomedAt = point;
    this.listener.zoom(scale);
    this.listener.pan(center);
    // A trackpad sends several wheel events per frame; apply this one now so the
    // next builds on it instead of on the last rendered frame (which dropped steps).
    this.projection.pxPerM = scale;
    this.projection.center = center;
  };
  /** Moves the zoom to where the art is sharp, around the place that the wheel zoomed at. */
  private restZoom(state: Map2dFrame, shownPxPerM: number): void {
    const p = this.projection, rest = this.zoomRest.show(p, state.nowMs, Boolean(state.reduceMotion));
    const pxPerM = clampMap2dScale(rest.pxPerM, p.dpr, p.minPxPerM), resting = rest.resting;
    if (pxPerM !== p.pxPerM && this.zoomedAt && !state.following) Object.assign(p.center, centerAfterZoom({ ...p, pxPerM: shownPxPerM }, this.zoomedAt, pxPerM));
    p.pxPerM = pxPerM;
    if (resting) this.zoomedAt = null;
    // At rest the map is drawn sharp once more, also when the last step has not changed the zoom.
    if (resting && this.zooming) this.changes.invalidate();
    this.zooming = !resting;
    if (pxPerM !== state.projection.pxPerM) this.listener.zoom(pxPerM);
  }
  private propAt(point: ScreenPoint): string | null {
    return pickMap2dProp(this.state?.layout?.props ?? [], this.projection, point)?.id ?? null;
  }
  private drawPropEditing(ctx: CanvasRenderingContext2D, p: Map2dProjection, state: Map2dFrame): void {
    const props = state.layout?.props ?? [];
    drawMap2dSelectedProps(ctx, p, props, state.selectedPropIds ?? []);
    const marquee = this.pointer?.marquee;
    if (marquee && this.pointer) {
      const box = screenBox(this.pointer.start, marquee);
      ctx.beginPath();
      ctx.rect(box.left, box.top, box.right - box.left, box.bottom - box.top);
      ctx.fillStyle = MARQUEE_FILL;
      ctx.fill();
      strokeMarker(ctx, MARKER.frame, MARQUEE_LINE_WIDTH_PX);
    }
    const move = this.pointer?.moveProp;
    if (move?.target && state.layout) {
      // Check the new spot against the layout without the moved prop, so it does not collide with itself.
      const others = { ...state.layout, props: props.filter((prop) => prop.id !== move.id) };
      const dragged = props.find((prop) => prop.id === move.id);
      const rotation = dragged?.rotation ?? 0;
      const key = `move|${move.id}|${move.target.x.toFixed(2)}|${move.target.z.toFixed(2)}`;
      if (this.ghostFeedback?.key !== key || this.ghostFeedback.layout !== state.layout) this.ghostFeedback = { key, layout: state.layout, feedback: placementFeedback(move.asset, move.target.x, move.target.z, others, rotation) };
      drawMap2dPlacementGhost(ctx, p, move.asset, move.target, this.ghostFeedback.feedback, rotation);
      // The rest of a multi-selection follows by the same offset (outline only; the drop checks every prop).
      const selected = state.selectedPropIds ?? [];
      if (dragged && selected.length > 1 && selected.includes(move.id)) {
        const dx = move.target.x - dragged.x, dz = move.target.z - dragged.z;
        const followers = props.filter((prop) => prop.id !== move.id && selected.includes(prop.id)).map((prop) => ({ ...prop, x: prop.x + dx, z: prop.z + dz }));
        drawMap2dSelectedProps(ctx, p, followers, followers.map((prop) => prop.id));
      }
      return;
    }
    const asset = state.placingAsset, hover = this.hoverWorld, layout = state.layout;
    if (!asset || !hover || !layout) return;
    const set = state.previewSet?.(hover);
    if (set) { drawMap2dSetGhost(ctx, p, set); return; }
    const key = `${asset}|${hover.x.toFixed(2)}|${hover.z.toFixed(2)}|${props.length}`;
    if (this.ghostFeedback?.key !== key || this.ghostFeedback.layout !== layout) this.ghostFeedback = { key, layout, feedback: placementFeedback(asset, hover.x, hover.z, layout) };
    drawMap2dPlacementGhost(ctx, p, asset, hover, this.ghostFeedback.feedback);
  }
  private resizeCanvas(): void {
    const p = this.projection;
    const width = Math.round(p.widthPx * p.dpr);
    const height = Math.round(p.heightPx * p.dpr);
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.changes.invalidate();
  }
  frame(state: Map2dFrame): Map2dPoint | undefined {
    // A painted map looks good at every zoom; older maps switch to coloured areas when they get small.
    state = { ...state, idleAnimationsEnabled: Boolean(state.idleAnimationsEnabled && !state.reduceMotion), presentation: state.layout?.ground ? "immersive" : map2dPresentationForScale(state.projection.pxPerM, Boolean(state.editing || state.editProps)) };
    const idleAnimationsChanged = state.idleAnimationsEnabled !== this.state?.idleAnimationsEnabled;
    this.state = state;
    const language = personSettings.shown().language;
    if (language !== this.signLanguage) { this.signLanguage = language; this.changes.invalidate(); }
    this.canvas.style.display = state.visible ? "block" : "none";
    if (!state.visible) {
      if (this.doorAnimationFrame) cancelAnimationFrame(this.doorAnimationFrame);
      this.doorAnimationFrame = 0;
      this.pointer = null;
      this.canvas.style.cursor = "";
      this.travelPress.reset();
      this.changes.invalidate();
      return;
    }
    if (this.previousEditing !== Boolean(state.editing)) this.changes.invalidate();
    this.previousEditing = Boolean(state.editing);
    if (this.heightSource !== state.layout) { this.heightSource = state.layout; this.projection.heightAt = state.layout ? groundHeight(state.layout) : undefined; }
    const playersChanged = this.playerFrames.update(state.players, state.localId, state.deltaS, !state.reduceMotion, this.projection.heightAt);
    const petsChanged = updateMap2dPets(this.pets, this.playerFrames.players, state.deltaS, this.projection.heightAt) && state.presentation !== "simplified";
    const p = this.projection, shownPxPerM = p.pxPerM;
    p.minPxPerM = state.projection.minPxPerM;
    writeMap2dFollowProjection(p, state.projection, Boolean(state.following),
      state.localId ? this.playerFrames.players.get(state.localId) : undefined);
    if (state.view === "2d") this.restZoom(state, shownPxPerM);
    const local = state.localId ? this.playerFrames.players.get(state.localId) : undefined;
    if (state.view === "2d" && state.following && !state.editing && local) {
      this.followFraming.frame(p, { left: 0, top: 0, right: p.widthPx, bottom: p.heightPx }, local, this.playerFrames.players, state.localId, state.focusSessionIds, nameScale(), this.framingContext);
    }
    this.resizeCanvas();
    const riddenCreatureChanged = this.creatureFrames.update(this.playerFrames.players, state.deltaS, state.nowMs, Boolean(state.idleAnimationsEnabled), Boolean(state.reduceMotion), player => personOnScreen(p, player));
    const parkedCreatureChanged = this.creatureFrames.idleChanged(state.layout?.props ?? [], p, state.nowMs, Boolean(state.idleAnimationsEnabled));
    const sceneChanged = this.changes.update(
      state,
      p,
      0,
      this.portraits.revision,
    );
    const animatingSprite = [...this.playerFrames.players.values()].some((player) => personOnScreen(p, player) && (player.visual.danceElapsedS !== undefined ||
      (state.idleAnimationsEnabled && !player.vehicleId && player.visual.motion === "idle" && player.characterId && this.portraits.idleCycleMs(player.characterId))));
    const spriteAnimationDue = state.presentation !== "simplified" && (spriteRedrawDue(animatingSprite, state.nowMs, this.lastSpriteAnimationDrawMs) || !!state.activityStates?.some(game => ["tennis", "badminton", "pingpong", "golf", "football"].includes(game.kind)));
    const propTick = state.reduceMotion ? 0 : propAnimationTick(state.nowMs);
    const propAnimationDue = state.presentation !== "simplified" && propTick !== this.lastPropAnimationTick && this.propsMove;
    if (propAnimationDue) { this.lastPropAnimationTick = propTick; setMap2dPropAnimationTick(propTick); }
    const environmentChanged = this.environment.update(state.nowMs, Boolean(state.visible && !state.editing && !state.editProps && state.idleAnimationsEnabled && !state.reduceMotion && state.presentation !== "simplified"));
    // Keep redrawing while floor tiles are still being built, so a still map sharpens within a few frames.
    const tilesPending = this.detailTilesPending;
    this.detailTilesPending = false;
    if (environmentChanged || playersChanged || petsChanged || sceneChanged || riddenCreatureChanged || parkedCreatureChanged || spriteAnimationDue || idleAnimationsChanged || propAnimationDue || tilesPending || artRedrawDue(state.nowMs)) {
      this.drawFrame(state);
      if (animatingSprite) this.lastSpriteAnimationDrawMs = state.nowMs;
    }
    return p.center;
  }
  private lastPropAnimationTick = -1;
  /** Whether the last drawn frame showed a prop that glows, blinks or steams. */
  private propsMove = false;
  private readonly propIndexes = new WeakMap<readonly RoomLayoutProp[], Map<string, RoomLayoutProp>>();

  private drawFrame(state: Map2dFrame): void {
    const p = onWholePixels(this.projection);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    beginMap2dSpriteFrame({ x: p.widthPx / 2, y: p.heightPx / 2 });
    beginArtFrame();
    ctx.setTransform(p.dpr, 0, 0, p.dpr, 0, 0);
    ctx.fillStyle = ctx.createPattern(spaceStarTile(), "repeat") ?? MAP2D_COLORS.outside;
    ctx.fillRect(0, 0, p.widthPx, p.heightPx);
    let movingVehicleProps: RoomLayoutProp[] = [];
    const movingVehicleIds = new Set<string>();
    if (state.layout) {
      for (const player of this.playerFrames.players.values()) {
        if (!player.vehiclePropId || movingVehicleIds.has(player.vehiclePropId)) continue;
        const props = state.layout.props;
        let index = this.propIndexes.get(props);
        if (!index) {
          index = new Map(props.map(prop => [prop.id, prop]));
          this.propIndexes.set(props, index);
        }
        const prop = index.get(player.vehiclePropId);
        if (!prop) continue;
        movingVehicleIds.add(player.vehiclePropId);
        const driving = Boolean(player.vehicleId);
        const movedProp = {
          ...prop,
          x: driving ? player.x : player.vehiclePropX ?? prop.x,
          z: driving ? player.z : player.vehiclePropZ ?? prop.z,
          rotation: driving ? player.rotation : player.vehiclePropRotation ?? prop.rotation,
        };
        movingVehicleProps.push(movedProp);
      }
    }
    for (const [sessionId, player] of this.playerFrames.players) {
      if (!player.vehicleId || player.vehiclePropId) continue;
      const definition = ROOM_PROP_CATALOG.find(item => item.vehicleId === player.vehicleId);
      if (!definition) continue;
      movingVehicleProps.push({
        id: `auto-vehicle:${sessionId}`,
        asset: definition.asset,
        x: player.x,
        z: player.z,
        rotation: player.rotation,
        width: definition.width,
        depth: definition.depth,
        collision: false,
      });
    }
    movingVehicleProps = this.creatureFrames.props(state.layout?.props ?? [], movingVehicleProps, state.nowMs, Boolean(state.idleAnimationsEnabled), Boolean(state.reduceMotion));
    for (const prop of movingVehicleProps) movingVehicleIds.add(prop.id);
    const vehicleIds = [...movingVehicleIds].sort().join("|");
    if (this.staticLayoutSource !== state.layout || this.staticVehicleIds !== vehicleIds) {
      this.staticLayoutSource = state.layout;
      this.staticVehicleIds = vehicleIds;
      this.staticLayout = state.layout && movingVehicleIds.size
        ? { ...state.layout, props: state.layout.props.filter(prop => !movingVehicleIds.has(prop.id)) }
        : state.layout;
      this.scenery = state.layout && this.staticLayout ? [...this.staticLayout.props, ...treesBeyond(state.layout)] : [];
    }
    const visibleProps = movingVehicleProps.length ? [...this.scenery, ...movingVehicleProps] : this.scenery;
    this.drawBackground(ctx, p, state);
    if (state.layout) drawCityBackdrop(ctx, p, state.layout);
    if (state.proximityDomes?.length) drawMap2dProximityDomes(ctx, p, state.proximityDomes, proximityDomeRooms(state.layout));
    if (state.destination) drawMap2dDestination(ctx, p, state.destination);
    const signs = placeMap2dRoomSigns(ctx, p, state.layout), ownUsername = state.localId ? this.playerFrames.players.get(state.localId)?.username : undefined;
    const villageSigns = state.layout ? placeVillageSigns(ctx, p, state.layout, ownUsername) : [];
    let doorAnimationActive = false;
    this.names = drawMap2dDynamic(
      ctx,
      p,
      kartVisiblePeople(this.playerFrames.players,state.activityStates ?? []),
      state.localId,
      state.speaking,
      this.changes.activeDecorations,
      state.nowMs,
      this.portraits,
      state.presentation,
      movingVehicleProps,
      undefined,
      state.layout?.props,
      state.presentation === "simplified" ? undefined : (actors, everybody) => { doorAnimationActive = drawMap2dSceneOverlay(ctx, p, visibleProps, this.staticLayout, actors, everybody, state.nowMs, {
          editing: Boolean(state.editing),
          editProps: Boolean(state.editProps),
          currentPrivateZoneId: state.currentPrivateZoneId,
          lockedZoneIds: state.lockedZoneIds,
        }, signs, villageSigns, { cache: this.scene, still: this.scenery, moving: movingVehicleProps, zooming: this.zooming, atmosphere: hidden => this.environment.draw(ctx, p, state.layout, hidden) }); },
      () => {
        drawMap2dKart(ctx,p,visibleProps,state.activityStates ?? [],state.activityNowMs ?? Date.now(),state.localId);
        drawMap2dFootball(ctx, p, visibleProps, state.activityStates ?? [], state.activityNowMs ?? Date.now(), this.playerFrames.players, state.localId);
        drawMap2dGolf(ctx, p, visibleProps, state.activityStates ?? [], state.activityNowMs ?? Date.now(), state.localId, state.golfAim);
        drawMap2dBadminton(ctx, p, visibleProps, state.activityStates ?? [], state.activityNowMs ?? Date.now(), this.playerFrames.players);
        if (state.presentation !== "simplified") drawMap2dInteraction(ctx, p, visibleProps, state.authoritativeLocal ?? (state.localId ? this.playerFrames.players.get(state.localId) : undefined));
        if (state.editProps) this.drawPropEditing(ctx, p, state);
      },
      this.pets,
      state.idleAnimationsEnabled,
      [...signs, ...villageSigns.filter(({ kind }) => kind !== "desk")],
    );
    if (doorAnimationActive && !this.doorAnimationFrame) {
      this.doorAnimationFrame = requestAnimationFrame(() => {
        this.doorAnimationFrame = 0;
        const latestState = this.state;
        if (latestState?.visible) this.drawFrame({ ...latestState, nowMs: performance.now(), deltaS: 0 });
      });
    }
    const sprites = endMap2dSpriteFrame();
    endArtFrame();
    this.prepareMap(state.layout);
    if (sprites.pending) this.detailTilesPending = true;
    this.propsMove = sprites.moving;
  }
  private preparedLayout: RoomLayout | null = null;
  /** Has the pictures of the whole map painted in the background, once for each version of the map. */
  private prepareMap(layout: RoomLayout | null): void {
    if (layout === this.preparedLayout) return;
    if (this.preparedLayout) pictureBases.delete(this.preparedLayout);
    this.preparedLayout = layout;
    if (!layout) return;
    const sprites = spritesOfMap(layout, this.projection.center);
    prepareArt(sprites);
    pictureBases.set(layout, { ground: this.ground, heightAt: this.projection.heightAt, sprites, foregroundPending: () => this.detailTilesPending });
  }
  private drawBackground(ctx: CanvasRenderingContext2D, p: Map2dProjection, state: Map2dFrame): void {
    if (this.staticLayout?.ground) {
      // Shown until the map had arrived.
      this.staticLayer.release();
      this.overviewLayer.release();
      if (this.ground.draw(ctx, p, this.staticLayout)) this.detailTilesPending = true;
      return;
    }
    const background = state.presentation === "simplified" ? this.overviewLayer : this.staticLayer;
    background.update(this.staticLayout, state.widthM, state.depthM, state.configVersion, p.pxPerM, state.presentation);
    background.blit(ctx, p);
    // Sharp floors at play zoom: full-resolution tiles over the capped whole-map bitmap (map2dDetailTiles.ts).
    if (this.staticLayout && state.presentation !== "simplified" && p.pxPerM > this.staticLayer.bitmapPxPerM * 1.25
        && this.detailTiles.draw(ctx, p, this.staticLayout, this.staticLayer.contentKey, state.nowMs)) this.detailTilesPending = true;
  }
  enableSnapshots(queue: Parameters<AvatarPortraits["enableSnapshots"]>[0]): void {
    this.portraits.enableSnapshots(queue);
  }
  /** Cancel captured input and auxiliary drawing before another renderer takes over. */
  suspend(): void {
    const pointer = this.pointer;
    // Leave the last frame visible until WebGL has submitted its first frame.
    if (this.state) this.state = { ...this.state, visible: false };
    if (this.doorAnimationFrame) cancelAnimationFrame(this.doorAnimationFrame);
    this.doorAnimationFrame = 0;
    this.prepareMap(null);
    this.scene.dispose();
    this.changes.invalidate();
    this.pointer = null;
    this.canvas.style.cursor = "";
    this.travelPress.reset();
    this.hoverWorld = null;
    if (pointer && this.canvas.hasPointerCapture?.(pointer.id)) this.canvas.releasePointerCapture(pointer.id);
  }
  dispose(): void {
    if (this.doorAnimationFrame) cancelAnimationFrame(this.doorAnimationFrame);
    this.doorAnimationFrame = 0;
    this.staticLayer.dispose();
    this.overviewLayer.dispose();
    this.detailTiles.dispose();
    this.prepareMap(null);
    this.ground.dispose();
    this.scene.dispose();
    this.portraits.dispose();
    this.pets.clear();
    this.playerFrames.clear();
    this.creatureFrames.clear();
    this.lastSpriteAnimationDrawMs = Number.NEGATIVE_INFINITY;
    this.staticLayoutSource = undefined;
    this.staticLayout = null;
    this.canvas.removeEventListener("pointerdown", this.pointerDown);
    this.canvas.removeEventListener("pointermove", this.pointerMove);
    this.canvas.removeEventListener("pointerleave", this.pointerLeave);
    this.canvas.removeEventListener("pointerup", this.pointerUp);
    this.canvas.removeEventListener("pointercancel", this.pointerCancel);
    this.canvas.removeEventListener("lostpointercapture", this.pointerCancel);
    this.canvas.removeEventListener("wheel", this.wheel);
    this.canvas.removeEventListener("contextmenu", this.contextMenu);
  }
}
