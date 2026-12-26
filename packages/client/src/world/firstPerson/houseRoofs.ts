import { personSettings } from "../../settings/browserSettings";
import * as THREE from "three";
import { artNoise, hexRgb, toneRgb, type Rgb } from "@gammyverse/shared";
import { ROOM_SIGN } from "../roomSign";
import type { House, HouseDoor } from "./houses";
import { pictureTexture } from "./pictureTexture";
import { ceilingFaces, lintelFaces, roofFaces, SIGN, signFace, type Face } from "./roofShapes";
import { MOODS, type SkyMood } from "./skyMood";
import type { Picture } from "./skyPicture";

/** Tile pictures: 32 pixels are one metre, as everywhere on the map. */
const TILE_PX = 64, PX_PER_M = 32;
/** Deep warm colours that stand out from walls, trees and sky: red tiles for the houses of teams, golden shingles for the rooms everybody uses. */
const TEAM_ROOF = hexRgb("#b5462c"), SHARED_ROOF = hexRgb("#d0943a"), EDGE_WOOD = hexRgb("#6b3f1f"), LINTEL_WOOD = hexRgb("#5a3418");
const SIGN_PX = { width: 512, height: 72, padding: 26, font: 42, frame: 6, columns: 4, rows: 56 } as const;

/** Overlapping tiles in rows, painted light grey so that one picture serves every roof colour. */
function paintTiles(): Picture {
  const data = new Uint8Array(TILE_PX * TILE_PX * 4), ROW = 8, TILE = 8;
  for (let y = 0; y < TILE_PX; y += 1) for (let x = 0; x < TILE_PX; x += 1) {
    const row = Math.floor(y / ROW), shifted = (x + (row % 2) * (TILE / 2)) % TILE_PX, tile = Math.floor(shifted / TILE), own = 0.9 + artNoise(tile, row, 4) * 0.16, inTile = shifted % TILE, inRow = y % ROW;
    const shade = inRow === ROW - 1 || inTile === 0 ? 0.74 : inRow === 0 ? own * 1.08 : own, value = Math.min(255, Math.round(246 * shade));
    data.set([value, value, value, 255], (y * TILE_PX + x) * 4);
  }
  return { width: TILE_PX, height: TILE_PX, data };
}
/** Boards for ceilings, eaves and beams. */
function paintBoards(): Picture {
  const data = new Uint8Array(TILE_PX * TILE_PX * 4), BOARD = 16;
  for (let y = 0; y < TILE_PX; y += 1) for (let x = 0; x < TILE_PX; x += 1) {
    const board = Math.floor(y / BOARD), own = 0.95 + artNoise(board, 3) * 0.07, seam = y % BOARD === 0 || (x + board * 23) % TILE_PX === 0, value = Math.min(255, Math.round(240 * (seam ? 0.84 : own)));
    data.set([value, value, value, 255], (y * TILE_PX + x) * 4);
  }
  return { width: TILE_PX, height: TILE_PX, data };
}

type Tinted = { faces: readonly Face[]; colour: Rgb };
function mergedFaces(groups: readonly Tinted[]): THREE.BufferGeometry {
  const count = groups.reduce((sum, group) => sum + group.faces.length, 0), position = new Float32Array(count * 12), normal = new Float32Array(count * 12), uv = new Float32Array(count * 8), colour = new Float32Array(count * 12), index = new Uint32Array(count * 6), tint = new THREE.Color();
  let n = 0;
  for (const group of groups) for (const face of group.faces) {
    tint.set(toneRgb(group.colour, face.shade));
    const across = (face.u * PX_PER_M) / TILE_PX, up = (face.v * PX_PER_M) / TILE_PX, uvs = [0, 0, across, 0, across, up, 0, up];
    face.corners.forEach((corner, c) => { position.set(corner, n * 12 + c * 3); normal.set(face.normal, n * 12 + c * 3); colour.set([tint.r, tint.g, tint.b], n * 12 + c * 3); });
    uv.set(uvs, n * 8);
    index.set([n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3], n * 6);
    n += 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

/** A name sign over a door, with its width in metres. */
export type DoorSign = { door: HouseDoor; widthM: number };
/** Of things one can see through the roofs come first, so that water and glass lie right before them. */
const DRAWN_BEFORE_GLASS = -1;

/** Roofs, ceilings, door beams and name signs of all houses: four meshes for the whole map, only seen through one's own eyes. */
export class HouseRoofs {
  readonly root = new THREE.Group();
  private readonly own: { dispose(): void }[] = [];
  readonly signs: DoorSign[] = [];
  private readonly faded: THREE.Material[] = [];
  private readonly localizedSigns = new Map<"th" | "en", THREE.Mesh>();
  private readonly ceiling = new THREE.MeshBasicMaterial({ vertexColors: true });

  constructor(houses: readonly House[], doors: readonly HouseDoor[], offset: { x: number; z: number }) {
    this.root.name = "Roofs";
    this.root.position.set(offset.x, 0, offset.z);
    if (!houses.length) return;
    const tiles = pictureTexture(paintTiles()), boards = pictureTexture(paintBoards());
    const roofs = houses.map((house) => ({ ...roofFaces(house), colour: house.shared ? SHARED_ROOF : TEAM_ROOF })), ceilings = houses.map(ceilingFaces);
    this.ceiling.map = boards;
    this.add("tiles", mergedFaces(roofs.map((roof) => ({ faces: roof.tiles, colour: roof.colour }))), new THREE.MeshLambertMaterial({ map: tiles, vertexColors: true }));
    this.add("wood", mergedFaces([...roofs.map((roof) => ({ faces: roof.edge, colour: EDGE_WOOD })), ...doors.filter((door) => door.open).map((door) => ({ faces: lintelFaces(door), colour: LINTEL_WOOD }))]), new THREE.MeshLambertMaterial({ map: boards, vertexColors: true }));
    // Light from the windows and lamps reaches every corner: a ceiling keeps its own colour.
    const { board, beam } = MOODS.day.ceiling;
    this.add("ceilings", mergedFaces([...ceilings.map((ceiling) => ({ faces: ceiling.boards, colour: board })), ...ceilings.map((ceiling) => ({ faces: ceiling.beams, colour: beam }))]), this.ceiling);
    this.own.push(tiles, boards);
    if (doors.some(door => door.labels)) {
      for (const language of ["th", "en"] as const) {
        const mesh = this.addSigns(doors.map(door => ({ ...door, label: door.labels?.[language] ?? door.label })), language === "en");
        if (mesh) this.localizedSigns.set(language, mesh);
      }
    } else this.addSigns(doors);
  }

  /** In the evening the lamps colour the ceilings warm: the boards are painted for the day, so this is the way from one to the other. */
  setMood(mood: SkyMood): void {
    const day = new THREE.Color(MOODS.day.ceiling.board), now = new THREE.Color(MOODS[mood].ceiling.board);
    this.ceiling.color.setRGB(now.r / day.r, now.g / day.g, now.b / day.b);
  }

  /** 0 leaves the houses open, 1 closes them. */
  show(share: number): void {
    this.root.visible = share > 0;
    for (const material of this.faded) material.opacity = share;
    for (const [language, mesh] of this.localizedSigns) mesh.visible = language === personSettings.shown().language;
  }

  dispose(): void { for (const thing of this.own) thing.dispose(); this.root.removeFromParent(); }

  private add(name: string, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Roofs: ${name}`;
    // Rooms stay as light as they are from above, so roofs throw no shadow.
    mesh.raycast = () => {};
    // Always "transparent", also when closed: changing that would build new shaders in the middle of the way in.
    material.transparent = true;
    mesh.renderOrder = DRAWN_BEFORE_GLASS;
    this.faded.push(material);
    this.root.add(mesh);
    this.own.push(geometry, material);
    return mesh;
  }

  private addSigns(doors: readonly HouseDoor[], remember = true): THREE.Mesh | undefined {
    const named = doors.filter((door) => door.label), names = [...new Set(named.map((door) => door.label))].slice(0, SIGN_PX.columns * SIGN_PX.rows);
    if (!names.length) return;
    const { canvas, widthOf } = signSheet(names), rows = Math.ceil(names.length / SIGN_PX.columns), faces = named.flatMap((door) => { const place = names.indexOf(door.label), widthM = ((widthOf[place] ?? 0) / SIGN_PX.height) * SIGN.heightM; if (place < 0) return []; if (remember) this.signs.push({ door: door.labels ? { ...door, get label() { return door.labels![personSettings.shown().language]; } } : door, widthM }); return [{ place, face: signFace(door, widthM) }]; });
    const geometry = mergedFaces([{ faces: faces.map(({ face }) => face), colour: 0xffffff }]), uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
    faces.forEach(({ place }, n) => {
      const left = (place % SIGN_PX.columns) / SIGN_PX.columns, right = left + widthOf[place]! / SIGN_PX.width / SIGN_PX.columns, top = 1 - Math.floor(place / SIGN_PX.columns) / rows, bottom = top - 1 / rows;
      [[left, bottom], [right, bottom], [right, top], [left, top]].forEach(([u, v], c) => uv.setXY(n * 4 + c, u!, v!));
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const mesh = this.add("signs", geometry, new THREE.MeshBasicMaterial({ map: texture }));
    this.own.push(texture);
    return mesh;
  }
}

/** All names on one sheet. Light words on a wooden board, as on the signs of the 2D map. */
function signSheet(names: readonly string[]): { canvas: HTMLCanvasElement; widthOf: number[] } {
  const canvas = document.createElement("canvas"), context = canvas.getContext("2d")!, { width, height, padding, font, frame, columns } = SIGN_PX;
  canvas.width = width * columns;
  canvas.height = height * Math.ceil(names.length / columns);
  const letters = `700 ${font}px "IBM Plex Sans Thai Looped", "IBM Plex Sans", system-ui, sans-serif`;
  const widthOf = names.map((name, i) => {
    const x = (i % columns) * width, y = Math.floor(i / columns) * height;
    context.font = letters;
    const wide = Math.min(width, Math.ceil(context.measureText(name).width) + padding * 2);
    context.fillStyle = ROOM_SIGN.frame; context.fillRect(x, y, wide, height);
    context.fillStyle = ROOM_SIGN.board; context.fillRect(x + frame, y + frame, wide - frame * 2, height - frame * 2);
    context.textAlign = "center"; context.textBaseline = "middle"; context.fillStyle = ROOM_SIGN.words;
    context.fillText(name, x + wide / 2, y + height / 2 + 2, wide - padding);
    return wide;
  });
  return { canvas, widthOf };
}
