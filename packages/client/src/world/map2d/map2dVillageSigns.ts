import { roomPropDefinition, teamHouses, WALL_REACH_M, wallPieces, type HouseDesk, type RoomLayout, type WallPiece } from "@gammyverse/shared";
import { NAME_TAG } from "../people/personTag";
import { fitName, type NameRect } from "../people/nameLayout";
import { ROOM_SIGN } from "../roomSign";
import { AVATAR_SCREEN_HEIGHT_M } from "./avatarSpriteGeometry";
import { MAP2D_VERTICAL_LIFT_RATIO, onLevelOf, worldToScreen, type Map2dProjection } from "./map2dProjection";
import { wallFaceM, type Map2dActorPoint } from "./map2dWallDrawing";

// The names in a village. Each house and each shared room has one board that stands on its far wall, so it covers nothing
// inside, at every zoom. Desks have a small plate, only from nearby, on their front or on the floor behind the chair.

const FONT_FAMILY = `"IBM Plex Sans Thai Looped", "IBM Plex Sans", system-ui, sans-serif`;
const BOARD = { team: { font: `700 20px ${FONT_FAMILY}`, heightPx: 34 }, room: { font: `600 ${NAME_TAG.fontPx}px ${FONT_FAMILY}`, heightPx: 28 } } as const;
const PLATE = { font: `600 16px ${FONT_FAMILY}`, heightPx: 22, paddingPx: 6, minWidthPx: 26, maxWidthM: 1.5 } as const;
const PADDING_PX = 12, FRAME_PX = 2, TEAM_STRIPE_PX = 6;
/** The board of a team may be this much wider than its house: the ways between the houses are wider than that. */
const TEAM_OVERHANG_M = 3;
/** A plate is shown from this zoom on, when about a dozen desks are on the screen. */
export const DESK_PLATE_MIN_PX_PER_M = 48;
/** The front of a desk reaches this far up from the floor; the plate hangs in its middle. */
const DESK_FRONT_M = 0.72;
/** The plate of somebody who sits with their back to us lies on the floor, this far south of the middle of their chair. */
const BEHIND_CHAIR_M = 0.42;
/** The low near wall of a house hides the front of a desk that stands this close to it: then the plate hangs on that wall. */
const DESK_AT_WALL_M = 1;
/** People stand on what lies on the floor, as on a rug. */
const ON_FLOOR_DEPTH = -1.2e9, IN_FRONT_M = 0.002;
const PERSON_HALF_WIDTH_M = 0.45, FAINT_ALPHA = 0.25;

type Stretch = { from: number; to: number };
/** A house or room with its far wall. `tall`: where something inside rises above that wall. */
type Named = { name: string; colour?: string; middle: number; widthM: number; walls: readonly WallPiece[]; tall: readonly Stretch[] };
/** A desk with both of its places known, and the near wall that hides its front. */
type NamedDesk = Pick<HouseDesk, "number" | "owner"> & { seat: NonNullable<HouseDesk["seat"]>; desk: NonNullable<HouseDesk["desk"]>; wall?: WallPiece };
type Names = { places: readonly Named[]; desks: readonly NamedDesk[]; /** Areas that have no other sign. */ zoneIds: ReadonlySet<string> };
export type VillageSign = NameRect & { text: string; kind: "team" | "room" | "desk"; depth: number; colour?: string; own?: boolean };

type Area = { x: number; z: number; width: number; depth: number };
/** A wall belongs to the far side of a place when it is at most this far from its edge, or within the first third of a house with an alcove. */
const AT_EDGE_M = 0.6, ALCOVE_SHARE = 0.35;

function named(layout: RoomLayout, pieces: readonly WallPiece[], area: Area, name: string, reachM: number, colour?: string): Named | null {
  const north = area.z - area.depth / 2, west = area.x - area.width / 2, east = area.x + area.width / 2;
  const walls = pieces.filter((piece) => Math.min(east, piece.x + piece.length / 2) - Math.max(west, piece.x - piece.length / 2) > AT_EDGE_M && piece.z >= north - AT_EDGE_M && piece.z <= north + reachM);
  if (!walls.length || !name.trim()) return null;
  const tall = layout.props.flatMap((prop) => {
    if (prop.x < west || prop.x > east || prop.z < north || prop.z > area.z + area.depth / 2) return [];
    const wall = walls.find(({ x, length }) => Math.abs(prop.x - x) <= length / 2) ?? walls[0]!, topM = ((prop.elevation ?? 0) + (roomPropDefinition(prop.asset)?.height ?? 0)) * MAP2D_VERTICAL_LIFT_RATIO;
    return topM - (prop.z - wall.z) > wallFaceM(wall) ? [{ from: prop.x - prop.width / 2, to: prop.x + prop.width / 2 }] : [];
  });
  return { name: name.trim(), middle: area.x, widthM: area.width, walls, tall, ...(colour ? { colour } : {}) };
}

const namesByLayout = new WeakMap<RoomLayout, Names | null>();
/** What has a name in this village; null for maps from other generators. */
function namesOf(layout: RoomLayout): Names | null {
  const known = namesByLayout.get(layout);
  if (known !== undefined) return known;
  const houses = teamHouses(layout), across = houses.length ? wallPieces(layout).filter((piece) => piece.axis === "horizontal" && !piece.post) : [], pieces = across.filter((piece) => !piece.lowIn2d), near = across.filter((piece) => piece.lowIn2d);
  const zoneIds = new Set(houses.flatMap(({ tableId, desks }) => [tableId, ...desks.map(({ zoneId }) => zoneId)]));
  const teams = houses.map((house) => named(layout, pieces, house.area, house.name, house.area.depth * ALCOVE_SHARE, house.colour));
  const rooms = layout.zones.filter(({ id }) => !zoneIds.has(id)).flatMap((zone) => {
    // Nobody wants a board over a restroom; its picture and the list of places tell enough.
    if (zone.kind === "restroom") { zoneIds.add(zone.id); return []; }
    const room = named(layout, pieces, zone, zone.name, AT_EDGE_M);
    if (room) zoneIds.add(zone.id);
    return room ? [room] : [];
  });
  const desks = houses.flatMap((house) => house.desks).flatMap(({ number, owner, seat, desk }): NamedDesk[] => {
    if (!seat || !desk) return [];
    const front = desk.z + desk.depth / 2, wall = near.find((piece) => piece.z >= front && piece.z - front <= DESK_AT_WALL_M && Math.abs(piece.x - desk.x) <= piece.length / 2);
    return [{ number, owner, seat, desk, ...(wall ? { wall } : {}) }];
  });
  const names = houses.length ? { places: [...teams.filter((team) => team !== null), ...rooms], desks, zoneIds } : null;
  namesByLayout.set(layout, names);
  return names;
}
/** Whether the village signs name this area already, so that it needs no sign of its own. */
export const namedInVillage = (layout: RoomLayout, zoneId: string): boolean => namesOf(layout)?.zoneIds.has(zoneId) ?? false;

/** The middle of a board on the wall: as near to the middle of the house as an alcove and tall things allow. */
export function boardPlace({ walls, tall, middle }: Pick<Named, "walls" | "tall" | "middle">, widthM: number): { wall: WallPiece; x: number } {
  // Pieces of one straight wall count together: a board may hang over a doorway.
  const rows = [...new Set(walls.map(({ z }) => z))].map((z) => { const row = walls.filter((wall) => wall.z === z); return { wall: row[0]!, from: Math.min(...row.map(({ x, length }) => x - length / 2)), to: Math.max(...row.map(({ x, length }) => x + length / 2)) }; });
  const free = tall.reduce((rest, thing) => rest.flatMap((part) => (thing.to <= part.from || thing.from >= part.to ? [part] : [{ ...part, to: thing.from }, { ...part, from: thing.to }])), rows);
  const nearest = (parts: typeof rows) => parts.filter(({ from, to }) => to - from >= widthM).map(({ wall, from, to }) => ({ wall, x: Math.max(from + widthM / 2, Math.min(to - widthM / 2, middle)) })).sort((a, b) => Math.abs(a.x - middle) - Math.abs(b.x - middle))[0];
  return nearest(free) ?? nearest(rows) ?? { wall: walls.reduce((far, wall) => (wall.z < far.z ? wall : far)), x: middle };
}

const onScreen = (p: Map2dProjection, { leftPx, topPx, widthPx, heightPx }: NameRect) => leftPx < p.widthPx && leftPx + widthPx > 0 && topPx < p.heightPx && topPx + heightPx > 0;

/** Where the names of the village are on the screen. */
export function placeVillageSigns(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout, ownUsername?: string): VillageSign[] {
  const names = namesOf(layout);
  if (!names) return [];
  ctx.save();
  const measure = (text: string) => ctx.measureText(text).width;
  const boards = names.places.flatMap((place): VillageSign[] => {
    const kind = place.colour ? "team" : "room", { font, heightPx } = BOARD[kind], extraPx = PADDING_PX * 2 + (place.colour ? TEAM_STRIPE_PX : 0), mostPx = (place.widthM + (place.colour ? TEAM_OVERHANG_M : 0)) * p.pxPerM - extraPx;
    ctx.font = font;
    const text = place.colour ? fitName(place.name, mostPx, measure) : place.name, wide = measure(text);
    // Two shared rooms stand wall to wall: a name that is wider than its room waits until one is nearer.
    if (!text || wide > mostPx) return [];
    const widthPx = Math.round(wide) + extraPx, { wall, x } = boardPlace(place, widthPx / p.pxPerM), foot = worldToScreen(onLevelOf(p, wall, WALL_REACH_M), { x, z: wall.z - wall.thickness / 2 });
    return [{ text, kind, widthPx, heightPx, leftPx: Math.round(foot.x - widthPx / 2), topPx: Math.round(foot.y - wallFaceM(wall) * p.pxPerM) - heightPx, depth: Number.POSITIVE_INFINITY, ...(place.colour ? { colour: place.colour } : {}) }];
  });
  ctx.font = PLATE.font;
  const plates = p.pxPerM < DESK_PLATE_MIN_PX_PER_M ? [] : names.desks.map(({ number, owner, seat, desk, wall }): VillageSign => {
    const text = fitName(owner ?? String(number), PLATE.maxWidthM * p.pxPerM - PLATE.paddingPx * 2, measure), widthPx = Math.max(PLATE.minWidthPx, Math.round(measure(text)) + PLATE.paddingPx * 2), southZ = desk.z + desk.depth / 2;
    const own = owner !== null && owner.toLocaleLowerCase() === ownUsername?.toLocaleLowerCase(), plate = { text, kind: "desk" as const, widthPx, heightPx: PLATE.heightPx, ...(own ? { own } : {}) };
    const at = (x: number, middlePx: number, depth: number): VillageSign => ({ ...plate, leftPx: Math.round(x - widthPx / 2), topPx: Math.round(middlePx - PLATE.heightPx / 2), depth });
    if (seat.looks === "north") { const floor = worldToScreen(p, { x: seat.x, z: seat.z + BEHIND_CHAIR_M }); return at(floor.x, floor.y + PLATE.heightPx / 2, ON_FLOOR_DEPTH); }
    if (wall) { const southM = wall.z + wall.thickness / 2, foot = worldToScreen(onLevelOf(p, wall, WALL_REACH_M), { x: desk.x, z: southM }); return at(foot.x, foot.y - (wallFaceM(wall) * p.pxPerM) / 2, southM + IN_FRONT_M); }
    const front = worldToScreen(p, { x: desk.x, z: southZ });
    return at(front.x, front.y - (DESK_FRONT_M * MAP2D_VERTICAL_LIFT_RATIO * p.pxPerM) / 2, southZ + IN_FRONT_M);
  });
  ctx.restore();
  return [...boards, ...plates].filter((sign) => onScreen(p, sign));
}

/** A board turns faint while somebody is behind it. Plates never cover anybody. */
const covers = (p: Map2dProjection, sign: VillageSign, people: readonly Map2dActorPoint[]) => sign.kind !== "desk" && people.some((person) => {
  const { x, y } = worldToScreen(p, person);
  return x + PERSON_HALF_WIDTH_M * p.pxPerM > sign.leftPx && x - PERSON_HALF_WIDTH_M * p.pxPerM < sign.leftPx + sign.widthPx && y > sign.topPx && y - AVATAR_SCREEN_HEIGHT_M * p.pxPerM < sign.topPx + sign.heightPx;
});

export function drawVillageSign(ctx: CanvasRenderingContext2D, p: Map2dProjection, sign: VillageSign, people: readonly Map2dActorPoint[]): void {
  const { text, kind, leftPx, topPx, widthPx, heightPx, colour, own } = sign, stripe = colour ? TEAM_STRIPE_PX : 0;
  ctx.save();
  if (covers(p, sign, people)) ctx.globalAlpha = FAINT_ALPHA;
  ctx.fillStyle = kind === "desk" ? NAME_TAG.frame : ROOM_SIGN.frame;
  ctx.fillRect(leftPx, topPx, widthPx, heightPx);
  ctx.fillStyle = kind === "desk" ? (own ? NAME_TAG.ownPaper : NAME_TAG.paper) : ROOM_SIGN.board;
  ctx.fillRect(leftPx + FRAME_PX, topPx + FRAME_PX, widthPx - FRAME_PX * 2, heightPx - FRAME_PX * 2);
  if (colour) { ctx.fillStyle = colour; ctx.fillRect(leftPx + FRAME_PX, topPx + FRAME_PX, stripe, heightPx - FRAME_PX * 2); }
  ctx.font = kind === "desk" ? PLATE.font : BOARD[kind].font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = kind === "desk" ? NAME_TAG.ink : ROOM_SIGN.words;
  ctx.fillText(text, leftPx + stripe / 2 + widthPx / 2, topPx + heightPx / 2 + 1);
  ctx.restore();
}
