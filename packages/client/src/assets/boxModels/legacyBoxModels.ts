import { roomPropDefinition, type ShipProp, type ShipPropKind } from "@gammyverse/shared";
import { shipPropBoxes, type Box } from "./shipBoxModels";

// Box models for older catalog assets that room templates still place (fridges, bookcases, wall art, toilets...), built
// with the ship prop builders so every furnished room draws one consistent box-model style in 3D and 2D. Sizes come from
// the catalog (collision footprint where one is set, else the editor footprint) and the height.
const WHITE = "#eef1f4", STEEL = "#8d97a3", DARK = "#3a414c", CYAN = "#6fe3ff", WOOD = "#d9b98a", GREEN = "#5f9e58";
const BLUE = "#4a7fd0", RED = "#e05a47", AMBER = "#f4c95d", TEAL = "#4fb3a8", GLASS = "#8cc9f0";

const LEGACY: Record<string, [ShipPropKind, readonly [string, string, string]]> = {
  "office-wall-picture": ["frame", ["#c9a36b", "#2f5d8a", AMBER]],
  "kit:kitchenfridge": ["appliance", [WHITE, STEEL, CYAN]],
  "external-pixel-modern-office-pixel-modern-office-floor-lamp-34798ca7": ["floor-lamp", [DARK, "#fff2c4", AMBER]],
  "kit:bookcaseopenlow": ["shelf", [WOOD, BLUE, AMBER]],
  "external-pixel-modern-office-pixel-modern-office-bookshelf-binders-33ed7a74": ["shelf", [WHITE, BLUE, RED]],
  "kit:laptop": ["screen", [STEEL, BLUE, DARK]],
  "kit-food-kit-cup-coffee": ["basin", [WHITE, "#6b4a2f", AMBER]],
  "kit:kitchencoffeemachine": ["appliance", [DARK, STEEL, AMBER]],
  "external-cozy-home-interiors-cozy-home-interiors-plant-large-f54433e5": ["pot-plant", [GREEN, WHITE, TEAL]],
  "external-pixel-modern-office-pixel-modern-office-potted-monstera-ccc70f97": ["pot-plant", [GREEN, WHITE, TEAL]],
  "kit:plantsmall2": ["pot-plant", [GREEN, WHITE, AMBER]],
  "kit:plantsmall3": ["pot-plant", [GREEN, STEEL, CYAN]],
  "kit:televisionmodern": ["screen", [DARK, "#24324a", CYAN]],
  "kit:toilet": ["toilet", [WHITE, STEEL, CYAN]],
  "kit:bathroomsink": ["basin", [WHITE, STEEL, CYAN]],
  "kit:bathroommirror": ["frame", [STEEL, GLASS, CYAN]],
  "office-restroom-partition": ["frame", [WHITE, STEEL, TEAL]],
  "kit:trashcan": ["basin", [STEEL, DARK, GREEN]],
  "kit:desk": ["desk", [WHITE, STEEL, CYAN]],
  "kit:bench": ["bench", [STEEL, WOOD, CYAN]],
  "kit:tablecoffee": ["table", [WHITE, STEEL, CYAN]],
  "kit:sidetabledrawers": ["cabinet", [WHITE, STEEL, CYAN]],
  "kit:lampsquaretable": ["table-lamp", [WHITE, "#fff2c4", AMBER]],
  "kit:books": ["crate", [BLUE, RED, AMBER]],
  "kit:radio": ["appliance", [DARK, STEEL, CYAN]],
  "office-townhall-podium": ["podium", [DARK, STEEL, CYAN]],
  "quaternius-pirate-barrel": ["tank", [STEEL, DARK, AMBER]],
  "kenney-city-kit-suburban-planter": ["planter", [STEEL, GREEN, TEAL]],
  "external-cozy-home-interiors-cozy-home-interiors-throw-blanket-787c88d6": ["rug", [BLUE, WHITE, CYAN]],
  "external-pixel-modern-office-pixel-modern-office-monitor-arm-54a8d67b": ["screen", [DARK, BLUE, CYAN]],
  "computerScreen": ["screen", [DARK, BLUE, CYAN]],
  "external-cozy-home-interiors-cozy-home-interiors-computer-monitor-3e762133": ["screen", [DARK, BLUE, CYAN]],
  "kit:computerkeyboard": ["grate", [DARK, STEEL, CYAN]],
  "office-wayfinding-sign": ["sign", [DARK, CYAN, WHITE]],
  "office-townhall-stage": ["stage", [DARK, STEEL, CYAN]],
  "office-townhall-screen": ["screen", [DARK, "#24324a", CYAN]],
  "nature-quaternius-stylized-nature-megakit-clover-1": ["pot-plant", [GREEN, STEEL, TEAL]],
  "nature-quaternius-stylized-nature-megakit-clover-2": ["pot-plant", [GREEN, STEEL, TEAL]],
  // Garden and workshop rooms.
  "nature-kenney-nature-kit-bed": ["planter", [STEEL, GREEN, "#e97399"]],
  "nature-kaykit-forest-nature-bush-1-b-color1": ["pot-plant", [GREEN, STEEL, TEAL]],
  "nature-kaykit-forest-nature-bush-2-b-color1": ["pot-plant", [GREEN, STEEL, TEAL]],
  "kit-mini-forest-patch-grass": ["rug", [GREEN, "#7fb46f", GREEN]],
  "kit-mini-dungeon-dirt": ["rug", ["#7a5a3c", "#8d6b4a", "#7a5a3c"]],
  "kit-mini-dungeon-pot": ["tank", [WOOD, "#a3714a", GREEN]],
  "kit-city-kit-industrial-detail-tank": ["tank", [STEEL, DARK, AMBER]],
  "kit-factory-kit-conveyor-bars-stripe": ["grate", [DARK, AMBER, STEEL]],
  "nature-quaternius-stylized-nature-megakit-rockpath-square-small-2": ["grate", ["#9aa0a6", "#b8bdc2", "#7d838a"]],
};

/** Boxes for each legacy asset the templates place, keyed by asset id. */
export function legacyBoxModels(): Array<[asset: string, boxes: Box[]]> {
  return Object.entries(LEGACY).flatMap(([asset, [kind, colors]]) => {
    const definition = roomPropDefinition(asset);
    if (!definition) return [];
    const prop: ShipProp = {
      asset, label: definition.label, group: "", kind, colors, prompt: "", collision: definition.collision,
      widthM: definition.collisionWidth ?? definition.width, depthM: definition.collisionDepth ?? definition.depth, heightM: definition.height,
    };
    return [[asset, shipPropBoxes(prop)]];
  });
}
