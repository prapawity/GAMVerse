import type { RoomPropDefinition } from "../roomPropTypes.js";
import { ART_VOXELS_PER_M, type ArtGrid } from "../voxelArt/artGrid.js";
import type { Rgb } from "../voxelArt/artColour.js";

/** Text in both languages of the product. */
export type LocalText = { en: string; th: string };

/** The shelves of the object library, in the order the library shows them. */
export const ART_CATEGORIES = {
  desks: { en: "Desks & meeting", th: "โต๊ะทำงานและห้องประชุม" },
  seating: { en: "Chairs & sofas", th: "เก้าอี้และโซฟา" },
  storage: { en: "Shelves & storage", th: "ชั้นวางและตู้" },
  office: { en: "Office equipment", th: "อุปกรณ์สำนักงาน" },
  kitchen: { en: "Kitchen & café", th: "ครัวและคาเฟ่" },
  food: { en: "Food & drinks", th: "อาหารและเครื่องดื่ม" },
  tabletop: { en: "Small things", th: "ของวางบนโต๊ะ" },
  lighting: { en: "Lamps & lights", th: "โคมไฟและแสงสว่าง" },
  rugs: { en: "Rugs & mats", th: "พรมและเสื่อ" },
  walls: { en: "On the wall", th: "ของติดผนัง" },
  windows: { en: "Windows & curtains", th: "หน้าต่างและผ้าม่าน" },
  dividers: { en: "Dividers & structure", th: "ฉากกั้นและโครงสร้าง" },
  plants: { en: "Indoor plants", th: "ต้นไม้ในร่ม" },
  garden: { en: "Trees & garden", th: "ต้นไม้และสวน" },
  outdoor: { en: "Outdoor", th: "ของกลางแจ้ง" },
  fun: { en: "Games & music", th: "เกมและดนตรี" },
  events: { en: "Parties & seasons", th: "งานเลี้ยงและเทศกาล" },
  home: { en: "Home & rest", th: "บ้านและพักผ่อน" },
} as const satisfies Record<string, LocalText>;
export type ArtCategory = keyof typeof ART_CATEGORIES;

/** One colour or material choice of a model. The library shows the choices as swatches on one card. */
export type ArtFinish = { id: string; name: LocalText; swatch: Rgb };

export type ArtModelDef = {
  /** Saved with every placed object: never rename or reuse it. `gv-<model>` or `gv-<model>-<finish>`. */
  asset: string;
  /** The model without its finish, shared by all its colour choices. */
  model: string;
  name: LocalText;
  finish?: ArtFinish;
  category: ArtCategory;
  /** Extra words that find it in the library, in either language. */
  search?: readonly string[];
  /** Width, height and depth in cubes of 1/32 m. Must equal the size of what `build` returns (a test checks it). */
  size: readonly [nx: number, ny: number, nz: number];
  /** People walk around it. Leave it out for rugs, wall things and anything one can step over or under. */
  solid?: boolean;
  /** Ground that people cannot enter, in cubes, when it is smaller than the model (a tree is only its trunk). */
  blocks?: readonly [width: number, depth: number];
  /** People can sit: height of the seat in cubes. Long seats give one place per metre. */
  seat?: number;
  /** Small things can stand on top: height of that top in cubes. */
  top?: number;
  /** It stands on other things as well as on the floor. */
  small?: boolean;
  /** It hangs on a wall with its lower edge this many cubes above the floor. */
  wall?: number;
  /** It lies on the floor under everything else: rugs, mats, doormats. */
  flat?: boolean;
  /** Light it throws on the ground around it. */
  light?: { radiusM: number; colour: Rgb };
  build: () => ArtGrid;
};

const metres = (cubes: number) => cubes / ART_VOXELS_PER_M;

/** The entry of the shared prop catalog, which placement, collision and seating use on both sides. */
export function artCatalogEntry(def: ArtModelDef): RoomPropDefinition {
  const [nx, ny, nz] = def.size;
  const placement: Partial<RoomPropDefinition> = def.seat !== undefined
    ? { interaction: "sit", placementClass: "seat", seatHeight: metres(def.seat) }
    : def.top !== undefined ? { placementClass: "surface", supportsPlacement: "tabletop" }
    : def.small ? { placementClass: "small", allowFloorPlacement: true }
    : {};
  return {
    asset: def.asset,
    label: def.finish ? `${def.name.en}, ${def.finish.name.en}` : def.name.en,
    group: ART_CATEGORIES[def.category].en,
    width: metres(nx), depth: metres(nz), height: metres(def.top ?? ny),
    collision: Boolean(def.solid),
    ...(def.blocks ? { collisionWidth: metres(def.blocks[0]), collisionDepth: metres(def.blocks[1]) } : {}),
    ...(def.wall !== undefined ? { wallMounted: true } : {}),
    ...(def.category === "garden" || def.category === "outdoor" ? { editorRole: "map-component" as const } : {}),
    ...placement,
  };
}

/** One entry per finish of the same model. */
export function inFinishes<F extends ArtFinish>(finishes: readonly F[], make: (finish: F) => Omit<ArtModelDef, "asset" | "finish">): ArtModelDef[] {
  return finishes.map((finish) => { const def = make(finish); return { ...def, finish: { id: finish.id, name: finish.name, swatch: finish.swatch }, asset: `gv-${def.model}-${finish.id}` }; });
}
/** A model with a single look. */
export const single = (def: Omit<ArtModelDef, "asset" | "finish">): ArtModelDef => ({ ...def, asset: `gv-${def.model}` });
