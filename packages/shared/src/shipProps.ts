import type { RoomPropDefinition, RoomPropEditorRole } from "./roomPropTypes.js";

/**
 * The spaceship prop set (PROJECT_DOCS.md, Spaceship theme): one row per prop. The client builds each 3D model from
 * `kind` and `colors` (hand-authored box models, client/src/assets/boxModels), and the 2D sprite is generated with
 * Codex from `prompt` (four facings when `directional`). Sizes are real metres: width (x), depth (z), height.
 */
export type ShipPropKind =
  | "bed" | "cabinet" | "wardrobe" | "desk" | "table" | "round-table" | "chair" | "armchair" | "sofa" | "stool" | "bench"
  | "shelf" | "floor-lamp" | "table-lamp" | "rug" | "pot-plant" | "tree" | "screen" | "console" | "kiosk" | "rack"
  | "tank" | "crate" | "pod" | "basin" | "toilet" | "sign" | "podium" | "stage" | "trellis" | "goal" | "bleacher"
  | "bike" | "bot" | "pipe" | "grate" | "beacon" | "frame" | "appliance" | "locker" | "planter" | "hover-bike";

export type ShipProp = {
  asset: string;
  label: string;
  group: string;
  kind: ShipPropKind;
  widthM: number;
  depthM: number;
  heightM: number;
  collision: boolean;
  /** Main, secondary and accent colours for the box model. */
  colors: readonly [string, string, string];
  prompt: string;
  directional?: boolean;
  editorRole?: RoomPropEditorRole;
};

import { BLUE, CYAN, DARK, GLASS, GREEN, group, ORANGE, RED, STEEL, TEAL, WHITE, WOOD } from "./shipPropRows.js";
import { SHIP_PROPS_ROUND_1 } from "./shipPropsRound1.js";
import { SHIP_PROPS_ROUND_2 } from "./shipPropsRound2.js";
import { SHIP_PROPS_ROUND_3 } from "./shipPropsRound3.js";
import { SHIP_PROPS_ROUND_4 } from "./shipPropsRound4.js";
import { SHIP_PROPS_ROUND_5 } from "./shipPropsRound5.js";
import { SHIP_PROPS_ROUND_6 } from "./shipPropsRound6.js";

export const SHIP_PROPS: readonly ShipProp[] = [
  ...group("Cabin", undefined, [
    ["bed-pod", "Bed pod", "bed", 1.0, 2.0, 0.9, true, [WHITE, BLUE, CYAN], "sleeping pod bed: white shell, blue blanket, soft cyan reading light", true],
    ["nightstand", "Nightstand", "cabinet", 0.5, 0.4, 0.55, true, [WHITE, STEEL, CYAN], "small white nightstand with one drawer and a cyan light strip"],
    ["wardrobe", "Wardrobe", "wardrobe", 1.0, 0.6, 2.0, true, [WHITE, STEEL, CYAN], "tall white wardrobe with two sliding doors and a cyan seam", true],
    ["desk-compact", "Compact desk", "desk", 1.2, 0.6, 0.75, true, [WHITE, STEEL, DARK], "compact white composite desk on a steel frame with a cyan edge light and a slim monitor", true],
    ["bookshelf", "Bookshelf", "shelf", 0.9, 0.35, 1.8, true, [WHITE, WOOD, BLUE], "tall white bookshelf with colourful books", true],
    ["floor-lamp", "Floor lamp", "floor-lamp", 0.4, 0.4, 1.6, true, [STEEL, "#fff3c4", DARK], "slim steel floor lamp with a warm glowing shade"],
    ["table-lamp", "Table lamp", "table-lamp", 0.25, 0.25, 0.4, false, [STEEL, "#fff3c4", DARK], "small steel table lamp with a warm glowing shade"],
    ["rug-round", "Round rug", "rug", 1.6, 1.6, 0.02, false, ["#7aa3e6", "#a9c3f0", WHITE], "round soft blue rug with a lighter ring"],
    ["rug-long", "Long rug", "rug", 2.0, 1.2, 0.02, false, [TEAL, "#7fcfc4", WHITE], "rectangular teal rug with a light border"],
    ["plant-small", "Small plant", "pot-plant", 0.4, 0.4, 0.6, true, [GREEN, WHITE, STEEL], "small leafy plant in a white round pot"],
    ["plant-tall", "Tall plant", "pot-plant", 0.5, 0.5, 1.4, true, ["#4f8e4a", WHITE, STEEL], "tall leafy plant in a white cylinder pot"],
    ["armchair", "Armchair", "armchair", 0.8, 0.8, 0.9, true, [TEAL, "#3f9e94", DARK], "cozy teal armchair with rounded arms", true],
    ["side-table", "Side table", "round-table", 0.5, 0.5, 0.5, true, [WHITE, STEEL, CYAN], "small round white side table on a steel pedestal with a cyan ring"],
    ["dresser", "Dresser", "cabinet", 1.2, 0.5, 0.85, true, [WHITE, STEEL, CYAN], "low white dresser with three steel-handled drawers and a cyan light strip", true],
    ["mirror-stand", "Standing mirror", "frame", 0.6, 0.3, 1.7, true, [WHITE, GLASS, STEEL], "tall standing mirror in a white frame", true],
    ["desk-chair", "Desk chair", "chair", 0.55, 0.55, 0.95, true, [ORANGE, DARK, STEEL], "orange swivel desk chair on a five-star base", true],
  ]),
  ...group("Galley", undefined, [
    ["fridge", "Fridge", "appliance", 0.8, 0.7, 1.85, true, [WHITE, STEEL, CYAN], "tall white two-door fridge with a cyan status light", true],
    ["counter", "Counter", "cabinet", 1.0, 0.6, 0.9, true, [WHITE, "#c3cad2", STEEL], "white galley counter with a grey top and two doors", true],
    ["sink-counter", "Sink counter", "cabinet", 1.0, 0.6, 0.9, true, [WHITE, "#c3cad2", GLASS], "white galley counter with a steel sink and tap", true],
    ["stove", "Induction stove", "appliance", 0.8, 0.6, 0.9, true, [DARK, STEEL, RED], "dark induction stove with glowing red rings", true],
    ["coffee-machine", "Coffee machine", "appliance", 0.5, 0.45, 0.6, true, [DARK, STEEL, ORANGE], "compact espresso machine with an orange light", true],
    ["water-dispenser", "Water dispenser", "appliance", 0.4, 0.4, 1.3, true, [WHITE, GLASS, CYAN], "white water dispenser with a clear blue tank", true],
    ["food-printer", "Food printer", "appliance", 0.7, 0.6, 1.1, true, [STEEL, DARK, CYAN], "steel food printer cabinet with a glowing cyan window", true],
    ["microwave", "Microwave", "appliance", 0.5, 0.4, 0.3, false, [WHITE, DARK, CYAN], "small white microwave with a dark door", true],
    ["dining-table", "Dining table", "table", 1.4, 0.9, 0.75, true, [WHITE, STEEL, WOOD], "white dining table on steel legs"],
    ["dining-chair", "Dining chair", "chair", 0.45, 0.5, 0.9, true, [WHITE, TEAL, STEEL], "white dining chair with a teal seat", true],
    ["bar-stool", "Bar stool", "stool", 0.4, 0.4, 0.75, true, [STEEL, TEAL, DARK], "steel bar stool with a round teal seat"],
    ["bar-counter", "Bar counter", "cabinet", 2.0, 0.6, 1.05, true, [WHITE, STEEL, CYAN], "tall white bar counter with a steel top and a cyan light strip", true],
    ["vending-machine", "Vending machine", "appliance", 0.9, 0.8, 1.9, true, [BLUE, GLASS, CYAN], "blue snack vending machine with a glass front", true],
    ["trash-sorter", "Recycling sorter", "cabinet", 0.9, 0.45, 0.9, true, [STEEL, GREEN, BLUE], "steel recycling sorter with green and blue lids", true],
  ]),
  ...group("Meeting", undefined, [
    ["conference-table", "Conference table", "table", 2.4, 1.2, 0.75, true, [WHITE, STEEL, CYAN], "long white conference table with a cyan edge light"],
    ["meeting-chair", "Meeting chair", "chair", 0.55, 0.55, 0.9, true, [DARK, STEEL, TEAL], "dark meeting chair with a teal seat on a swivel base", true],
    ["holo-table", "Holo table", "round-table", 1.4, 1.4, 0.95, true, [DARK, CYAN, STEEL], "round dark holo table with a glowing cyan top"],
    ["wall-screen", "Wall screen", "screen", 2.0, 0.2, 1.4, false, [DARK, "#3b6fb5", CYAN], "large wall screen showing a blue chart", true],
    ["whiteboard", "Whiteboard", "frame", 1.6, 0.4, 1.8, true, [WHITE, STEEL, BLUE], "standing whiteboard with blue marker notes", true],
    ["podium", "Podium", "podium", 0.7, 0.5, 1.15, true, [WHITE, STEEL, CYAN], "white speaker podium with a cyan stripe", true],
    ["lounge-sofa", "Lounge sofa", "sofa", 2.1, 0.9, 0.85, true, [TEAL, "#3f9e94", DARK], "three-seat teal sofa with low back", true],
    ["lounge-chair", "Lounge chair", "armchair", 0.8, 0.8, 0.8, true, [WHITE, TEAL, STEEL], "white lounge chair with a teal cushion", true],
    ["coffee-table", "Coffee table", "table", 1.0, 0.6, 0.45, true, [WHITE, STEEL, CYAN], "low white composite coffee table on a steel frame with a cyan underglow"],
    ["planter-box", "Planter box", "planter", 1.2, 0.4, 0.7, true, [WHITE, GREEN, CYAN], "long white planter box with green leaves", true],
    ["locker", "Storage locker", "locker", 0.9, 0.5, 1.9, true, [STEEL, DARK, CYAN], "steel storage lockers with cyan handles", true],
  ]),
  ...group("Lobby", undefined, [
    ["reception-desk", "Reception desk", "desk", 2.4, 0.9, 1.1, true, [WHITE, WOOD, CYAN], "curved white reception desk with a wood top and cyan glow", true],
    ["info-kiosk", "Info kiosk", "kiosk", 0.6, 0.5, 1.5, true, [WHITE, "#3b6fb5", CYAN], "white information kiosk with a blue touch screen", true],
    ["waiting-bench", "Waiting bench", "bench", 1.6, 0.5, 0.45, true, [STEEL, TEAL, DARK], "steel waiting bench with teal cushions", true],
    ["waiting-sofa", "Waiting sofa", "sofa", 1.8, 0.8, 0.8, true, [BLUE, "#3d6ab3", DARK], "blue two-seat waiting sofa", true],
    ["stage-platform", "Stage platform", "stage", 3.0, 2.0, 0.4, false, [DARK, STEEL, CYAN], "dark stage platform with a cyan edge light"],
    ["auditorium-seat", "Auditorium seat", "chair", 0.55, 0.6, 0.9, true, [RED, DARK, STEEL], "red auditorium seat on a dark frame", true],
    ["speaker-tower", "Speaker tower", "appliance", 0.5, 0.5, 1.6, true, [DARK, STEEL, CYAN], "tall dark speaker tower with a cyan ring", true],
    ["banner", "Banner", "sign", 0.8, 0.3, 2.2, true, [BLUE, WHITE, CYAN], "tall blue standing banner with a white star logo", true],
    ["display-case", "Display case", "cabinet", 1.0, 0.5, 1.2, true, [WHITE, GLASS, CYAN], "white display case with a glass top", true],
    ["ship-model", "Ship model", "podium", 0.8, 0.8, 1.3, true, [WHITE, STEEL, CYAN], "small model spaceship on a white plinth"],
    ["indoor-tree", "Indoor tree", "tree", 0.9, 0.9, 2.4, true, ["#4f8e4a", WHITE, STEEL], "small indoor tree in a large white planter"],
    ["wayfinding", "Wayfinding sign", "sign", 0.6, 0.3, 2.0, true, [DARK, CYAN, WHITE], "dark wayfinding sign with glowing cyan arrows", true],
  ]),
  ...group("Washroom", undefined, [
    ["toilet-pod", "Toilet", "toilet", 0.45, 0.7, 0.8, true, [WHITE, STEEL, CYAN], "white wall-hung toilet with a steel flush plate", true],
    ["wash-basin", "Wash basin", "basin", 0.6, 0.45, 0.9, true, [WHITE, STEEL, GLASS], "white wash basin on a steel stand with a mirror", true],
    ["mirror-panel", "Mirror panel", "frame", 1.0, 0.2, 1.0, false, [STEEL, GLASS, CYAN], "wall mirror with a cyan light frame", true],
    ["hand-dryer", "Hand dryer", "appliance", 0.35, 0.25, 0.4, false, [WHITE, STEEL, CYAN], "white wall hand dryer", true],
    ["towel-rack", "Towel rack", "rack", 0.6, 0.3, 1.1, true, [STEEL, "#a9c3f0", WHITE], "steel towel rack with folded blue towels", true],
    ["shower-pod", "Shower pod", "pod", 1.0, 1.0, 2.1, true, [WHITE, GLASS, CYAN], "glass shower pod with a white base", true],
    ["partition", "Stall partition", "frame", 0.1, 1.5, 1.9, true, [WHITE, STEEL, CYAN], "white restroom stall partition panel", true],
    ["bin-small", "Small bin", "tank", 0.3, 0.3, 0.45, true, [STEEL, DARK, CYAN], "small steel bin with a dark lid"],
  ]),
  ...group("Work", undefined, [
    ["workstation", "Dual workstation", "desk", 1.6, 0.8, 1.2, true, [WHITE, DARK, "#3b6fb5"], "white desk with two monitors and a keyboard", true],
    ["server-rack", "Server rack", "rack", 0.7, 0.9, 2.0, true, [DARK, STEEL, CYAN], "dark server rack with blinking cyan lights", true],
    ["printer", "Printer", "appliance", 0.6, 0.5, 0.45, true, [WHITE, DARK, CYAN], "white office printer", true],
    ["filing-cabinet", "Filing cabinet", "cabinet", 0.5, 0.6, 1.3, true, [STEEL, DARK, CYAN], "steel filing cabinet with four drawers", true],
    ["standing-desk", "Standing desk", "desk", 1.4, 0.7, 1.1, true, [WHITE, DARK, "#3b6fb5"], "tall white composite standing desk on a steel column with a laptop and a cyan edge light", true],
    ["control-console", "Control console", "console", 1.6, 0.8, 1.1, true, [DARK, STEEL, CYAN], "curved ship control console with glowing cyan buttons", true],
    ["terminal", "Terminal", "kiosk", 0.5, 0.5, 1.3, true, [STEEL, "#3b6fb5", CYAN], "steel terminal post with a blue screen", true],
    ["supply-cart", "Supply cart", "rack", 0.8, 0.5, 0.9, true, [STEEL, ORANGE, DARK], "steel supply cart with orange bins", true],
    ["charging-dock", "Charging dock", "kiosk", 0.6, 0.4, 1.0, true, [WHITE, CYAN, DARK], "white charging dock with a cyan glow", true],
  ]),
  ...group("Garden dome", "map-component", [
    ["hydro-tree", "Hydroponic tree", "tree", 1.4, 1.4, 3.2, true, [GREEN, STEEL, CYAN], "broad tree in a round steel hydroponic pod with a cyan rim"],
    ["hydro-shrub", "Hydroponic shrub", "pot-plant", 0.9, 0.9, 1.0, true, [GREEN, STEEL, CYAN], "round shrub in a low steel pod with a cyan rim"],
    ["flower-tray", "Flower tray", "planter", 1.2, 1.2, 0.4, true, ["#e97379", STEEL, "#f4c95d"], "round hydroponic tray of colourful flowers"],
    ["planter-long", "Long planter", "planter", 2.0, 0.6, 0.7, true, [STEEL, GREEN, CYAN], "long steel hydroponic planter with leafy greens", true],
    ["garden-bench", "Garden bench", "bench", 1.6, 0.5, 0.5, true, [STEEL, WHITE, CYAN], "steel bench with white composite slats and a cyan glow underneath", true],
    ["water-tank", "Water tank", "tank", 1.2, 1.2, 1.6, true, [STEEL, GLASS, CYAN], "round steel water tank with a clear window"],
    ["garden-lamp", "Garden lamp", "floor-lamp", 0.3, 0.3, 1.2, true, [STEEL, CYAN, DARK], "short steel garden lamp with a cyan globe"],
    ["stepping-plate", "Stepping plate", "rug", 0.8, 0.8, 0.03, false, ["#c3cad2", STEEL, CYAN], "square steel stepping plate with cyan corners"],
    ["trellis", "Vine trellis", "trellis", 1.6, 0.4, 2.0, true, [STEEL, GREEN, CYAN], "steel trellis covered in green vines", true],
    ["grow-rack", "Grow rack", "rack", 1.2, 0.5, 1.8, true, [STEEL, GREEN, "#d36bff"], "steel grow rack with plants under purple grow lights", true],
  ]),
  ...group("Sports deck", "map-component", [
    ["goal", "Goal frame", "goal", 3.0, 1.2, 1.8, true, [WHITE, STEEL, CYAN], "white sports goal frame with a net", true],
    ["ball-rack", "Ball rack", "rack", 1.0, 0.5, 1.0, true, [STEEL, ORANGE, BLUE], "steel rack of orange and blue balls", true],
    ["scoreboard", "Scoreboard", "screen", 2.0, 0.4, 2.4, true, [DARK, CYAN, "#f4c95d"], "dark scoreboard on legs with glowing numbers", true],
    ["bleacher", "Bleacher", "bleacher", 3.0, 1.5, 1.2, true, [STEEL, BLUE, DARK], "three-step steel bleacher with blue seats", true],
    ["fitness-bike", "Fitness bike", "bike", 0.6, 1.2, 1.1, true, [DARK, CYAN, STEEL], "dark exercise bike with a cyan screen", true],
    ["weights-rack", "Weights rack", "rack", 1.2, 0.5, 1.2, true, [DARK, STEEL, RED], "dark weights rack with red dumbbells", true],
  ]),
  ...group("Corridor", "map-component", [
    ["light-pylon", "Light pylon", "beacon", 0.4, 0.4, 3.2, true, [STEEL, CYAN, DARK], "slim steel light pylon with a glowing cyan head"],
    ["recycler", "Recycler", "tank", 0.6, 0.6, 1.0, true, [STEEL, GREEN, CYAN], "steel recycler unit with a green lid"],
    ["cargo-crate", "Cargo crate", "crate", 1.0, 1.0, 1.0, true, [ORANGE, DARK, WHITE], "orange cargo crate with dark corners"],
    ["crate-stack", "Crate stack", "crate", 1.4, 1.0, 1.8, true, [STEEL, ORANGE, DARK], "stack of steel and orange cargo crates"],
    ["fuel-tank", "Fuel tank", "tank", 1.0, 1.0, 2.0, true, [WHITE, RED, STEEL], "tall white fuel tank with a red band"],
    ["pipe-junction", "Pipe junction", "pipe", 1.2, 0.6, 1.2, true, [STEEL, DARK, CYAN], "steel pipe junction with valves", true],
    ["vent-grate", "Vent grate", "grate", 1.0, 1.0, 0.04, false, [DARK, STEEL, CYAN], "square floor vent grate"],
    ["beacon", "Beacon", "beacon", 0.3, 0.3, 1.0, true, [DARK, "#f4c95d", STEEL], "short dark beacon post with an amber light"],
    ["airlock-frame", "Airlock frame", "frame", 2.4, 0.6, 2.8, true, [STEEL, DARK, "#f4c95d"], "heavy steel airlock door frame with amber hazard stripes", true],
    ["maintenance-bot", "Maintenance bot", "bot", 0.6, 0.6, 0.8, true, [WHITE, DARK, CYAN], "small round white maintenance robot with a cyan eye", true],
    ["hover-bike", "Hover bike", "hover-bike", 0.8, 2.0, 1.0, true, [RED, DARK, CYAN], "red hover bike with a cyan glow underneath", true],
  ]),
  ...SHIP_PROPS_ROUND_1,
  ...SHIP_PROPS_ROUND_2,
  ...SHIP_PROPS_ROUND_3,
  ...SHIP_PROPS_ROUND_4,
  ...SHIP_PROPS_ROUND_5,
  ...SHIP_PROPS_ROUND_6,
];

/** Catalog entries for the ship props, appended to ROOM_PROP_CATALOG. */
/** Ship tables, desks and counters hold tabletop items, whatever their label says. */
const SURFACE_KINDS: ReadonlySet<ShipPropKind> = new Set(["table", "round-table", "desk"]);

export const SHIP_PROP_CATALOG: RoomPropDefinition[] = SHIP_PROPS.map((prop) => ({
  asset: prop.asset, label: prop.label, group: prop.group, width: prop.widthM, depth: prop.depthM, height: prop.heightM,
  collision: prop.collision, ...(SURFACE_KINDS.has(prop.kind) ? { placementClass: "surface" as const } : {}), ...(prop.editorRole ? { editorRole: prop.editorRole } : {}),
}));
