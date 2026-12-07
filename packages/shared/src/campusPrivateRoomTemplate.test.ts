import { shipAsset } from "./shipSubstitutes.js";
import assert from "node:assert/strict";
import test from "node:test";
import { appendCampusStarterProps } from "./campusFurnishingPlacement.js";
import { WALL_MOUNTED_ASSETS } from "./campusRoomDecor.js";
import { campusPrivateRoomPlacements, STUDIO_REQUIRED_KEYS, STUDIO_SIZE_M } from "./campusPrivateRoomTemplate.js";
import { campusWorldFromConfig, isPositionWalkable } from "./index.js";
import { ROOM_PROP_CATALOG, roomPropCollisionFootprint, roomPropPlacementSupport, type RoomLayout, type RoomLayoutZone } from "./roomLayout.js";

const HALF_M = STUDIO_SIZE_M / 2;
const ZONE: RoomLayoutZone = { id: "private-0", name: "Studio", kind: "private", x: 0, z: 0, width: STUDIO_SIZE_M, depth: STUDIO_SIZE_M, color: "#ffffff" };
const EPSILON_M = 0.001;
const GRID_STEP_M = 0.25;
const RUG_ASSET = "external-pixel-modern-office-pixel-modern-office-floor-tile-carpet-01352f6c";
const SEAT_APPROACH_M = 1.4;
const VARIANTS = {
  bed: ["kit:bedsingle"],
  plant: ["kit:pottedplant", "kit:plantsmall1", "kit:plantsmall2", "kit:plantsmall3"],
};

function studio(zone = ZONE): RoomLayout {
  return {
    version: 1, props: [], zones: [zone],
    walls: [
      { id: "north", axis: "horizontal", x: zone.x, z: zone.z - HALF_M, length: STUDIO_SIZE_M, thickness: 0.2, height: 3 },
      { id: "south", axis: "horizontal", x: zone.x, z: zone.z + HALF_M, length: STUDIO_SIZE_M, thickness: 0.2, height: 3 },
      { id: "west", axis: "vertical", x: zone.x - HALF_M, z: zone.z, length: STUDIO_SIZE_M, thickness: 0.2, height: 3 },
      { id: "east", axis: "vertical", x: zone.x + HALF_M, z: zone.z, length: STUDIO_SIZE_M, thickness: 0.2, height: 3 },
    ],
    doors: ["north", "south"].map((wallId) => ({ id: `${zone.id}-entrance-${wallId}`, wallId, offset: 0, width: 1.4 })),
  };
}

test("private studios provide the full inventory in one of three stable layouts, mirrored or not", () => {
  const seen = Object.fromEntries(Object.keys(VARIANTS).map((key) => [key, new Set<string>()]));
  const layouts = new Set<string>();
  const mirrors = new Set<boolean>();
  for (let index = 0; index < 96; index += 1) {
    const zone = { ...ZONE, id: `team-${Math.floor(index / 8)}-private-${index}` };
    const placements = campusPrivateRoomPlacements(zone);
    const keys = placements.map((item) => item.key);
    for (const key of STUDIO_REQUIRED_KEYS) assert.ok(keys.includes(key), `${zone.id} has ${key}`);
    assert.equal(new Set(keys).size, keys.length, "keys are unique");
    assert.deepEqual(placements, campusPrivateRoomPlacements({ ...zone, name: "Renamed", ownerUsername: "changed" }));
    // Every layout has the same inventory; they differ in where the desk and the bed stand.
    const at = (key: string) => placements.find((item) => item.key === key)!;
    layouts.add(`${Math.abs(at("desk").xM - at("bed").xM) > 1}:${Math.sign(at("desk").zM)}`);
    mirrors.add(placements.find((item) => item.key === "desk")!.xM > 0);
    for (const [key, variants] of Object.entries(VARIANTS)) {
      const asset = placements.find((item) => item.key === key)!.asset;
      assert.ok(variants.includes(asset), `${key} uses an existing approved variant`);
      seen[key]!.add(asset);
    }
    for (const [key, asset] of Object.entries({
      desk: "external-pixel-modern-office-pixel-modern-office-desk-l-shaped-e63b68bc",
      chair: "kit:chairdesk", fridge: "kit:kitchenfridge",
      counter: "kit:kitchencabinet", storage: "kit:bookcaseopenlow",
    })) assert.equal(placements.find((item) => item.key === key)?.asset, asset);
  }
  assert.ok(layouts.size >= 2, "more than one arrangement is used");
  assert.deepEqual([...mirrors].sort(), [false, true], "both mirror orientations occur");
  for (const [key, variants] of Object.entries(VARIANTS)) assert.deepEqual([...seen[key]!].sort(), [...variants].sort(), `${key} varies across stable room identities`);
});

test("the three layouts really place the desk and the bed differently", () => {
  const arrangements = new Set<string>();
  for (let index = 0; index < 96; index += 1) {
    const placements = campusPrivateRoomPlacements({ ...ZONE, id: `team-1-office-${index}` });
    const at = (key: string) => placements.find((item) => item.key === key)!;
    arrangements.add(`${Math.sign(at("desk").xM) * Math.sign(at("bed").xM)}:${Math.sign(at("desk").zM) * Math.sign(at("bed").zM)}`);
  }
  assert.ok(arrangements.size >= 3, `desk and bed relation varies (${[...arrangements].join(" ")})`);
});

test("computer keyboards are tabletop items without classifying keyboard instruments as tabletop decor", () => {
  assert.equal(ROOM_PROP_CATALOG.find((item) => item.asset === "kit:computerkeyboard")?.placementClass, "small");
  assert.equal(ROOM_PROP_CATALOG.find((item) => item.asset.includes("keyboard-piano"))?.placementClass, "floor");
  // Studios no longer place a keyboard (the L-desk carries one), but a keyboard still needs a surface to stand on.
  assert.equal(roomPropPlacementSupport([], "kit:computerkeyboard", 0, 0), null);
});

test("studio variants are bounded, collision-free and supported at catalog surface elevations", () => {
  for (let index = 0; index < 24; index += 1) {
    const zone = { ...ZONE, id: `private-${index}`, x: 17, z: -21 };
    const props = appendCampusStarterProps(studio(zone));
    assert.ok(props.length >= STUDIO_REQUIRED_KEYS.length && props.length <= 24, `${props.length} props`);
    for (const prop of props) {
      const definition = ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset)!;
      assert.ok(definition);
      assert.equal(prop.width, definition.width);
      assert.equal(prop.depth, definition.depth);
      assert.equal(prop.collision, definition.collision);
      const cos = Math.abs(Math.cos(prop.rotation));
      const sin = Math.abs(Math.sin(prop.rotation));
      assert.ok(Math.abs(prop.x - zone.x) + (prop.width * cos + prop.depth * sin) / 2 < HALF_M);
      assert.ok(Math.abs(prop.z - zone.z) + (prop.width * sin + prop.depth * cos) / 2 < HALF_M);
      if (["monitor", "keyboard", "decor"].some((key) => prop.id.endsWith(`-starter-${key}`)) || prop.id.includes("-starter-shelf-decor")) {
        const support = roomPropPlacementSupport(props.filter((item) => item.id !== prop.id), prop.asset, prop.x, prop.z, prop.rotation);
        assert.ok(support, `${prop.id} has compatible support`);
        assert.equal(prop.elevation, support.elevation);
        assert.equal(support.prop.id, `${zone.id}-starter-${prop.id.includes("decor") ? "storage" : "desk"}`);
      } else if (!WALL_MOUNTED_ASSETS.has(prop.asset)) assert.equal(prop.elevation, undefined);
    }
    // Rugs lie under furniture by design, so they are not part of the clearance rule.
    const floorProps = props.filter((prop) => !prop.elevation && prop.asset !== shipAsset(RUG_ASSET));
    for (let firstIndex = 0; firstIndex < floorProps.length; firstIndex += 1) {
      const first = floorProps[firstIndex]!;
      const firstSize = roomPropCollisionFootprint(first);
      for (const second of floorProps.slice(firstIndex + 1)) {
        const secondSize = roomPropCollisionFootprint(second);
        assert.ok(
          Math.abs(first.x - second.x) >= (firstSize.width + secondSize.width) / 2 - EPSILON_M
          || Math.abs(first.z - second.z) >= (firstSize.depth + secondSize.depth) / 2 - EPSILON_M,
          `${first.id} clears ${second.id}`,
        );
        const visualSize = (prop: typeof first) => ({
          width: prop.width * Math.abs(Math.cos(prop.rotation)) + prop.depth * Math.abs(Math.sin(prop.rotation)),
          depth: prop.depth * Math.abs(Math.cos(prop.rotation)) + prop.width * Math.abs(Math.sin(prop.rotation)),
        });
        const firstVisual = visualSize(first);
        const secondVisual = visualSize(second);
        assert.ok(
          Math.abs(first.x - second.x) >= (firstVisual.width + secondVisual.width) / 2 - EPSILON_M
          || Math.abs(first.z - second.z) >= (firstVisual.depth + secondVisual.depth) / 2 - EPSILON_M,
          `${first.id} visual bounds clear ${second.id}`,
        );
      }
    }
    // Nothing is drawn through anything else: no rug under the desk, no second monitor on the L-desk.
    assert.ok(props.every((prop) => !prop.elevation || WALL_MOUNTED_ASSETS.has(prop.asset) || prop.id.includes("-starter-shelf-decor")), "studio pieces stand on the floor; only wall art hangs and decor sits on the bookcase");
    assert.equal(props.filter((prop) => prop.id.includes("-starter-art-")).length, 2, "a picture above the bed and one above the desk");
    const rugs = props.filter((prop) => prop.id.endsWith("-starter-rug"));
    assert.equal(rugs.length, 1, "one rug in the middle of the room");
    assert.equal(rugs[0]!.collision, false, "the rug stays walkable");
    assert.ok(props.length <= 15, `a studio stays uncluttered (${props.length} pieces)`);
  }
});

test("all studio layouts preserve the center, both entrances and every seat approach", () => {
  for (let index = 0; index < 48; index += 1) {
    const layout = studio({ ...ZONE, id: `private-${index}` });
    layout.props = appendCampusStarterProps(layout);
    const world = campusWorldFromConfig({ version: 1, layout });
    assert.ok(isPositionWalkable({ x: 0, z: 0 }, world), "room center stays open");
    const points = [{ x: 0, z: 0 }];
    const visited = new Set(["0,0"]);
    for (let cursor = 0; cursor < points.length; cursor += 1) {
      const current = points[cursor]!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = current.x + dx * GRID_STEP_M;
        const z = current.z + dz * GRID_STEP_M;
        const key = `${x},${z}`;
        if (Math.abs(x) > HALF_M + 0.5 || Math.abs(z) > HALF_M + 0.5 || visited.has(key)) continue;
        visited.add(key);
        if (isPositionWalkable({ x, z }, world)) points.push({ x, z });
      }
    }
    for (const z of [-HALF_M - 0.5, HALF_M + 0.5]) assert.ok(points.some((point) => point.x === 0 && point.z === z), `entrance ${z} reaches outside`);
    const seats = layout.props.filter((prop) => ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset)?.interaction === "sit");
    assert.ok(seats.length >= 2, "a studio has at least a chair and a bed");
    for (const seat of seats) {
      assert.ok(points.some((point) => Math.hypot(point.x - seat.x, point.z - seat.z) <= SEAT_APPROACH_M), `${seat.id} is approachable`);
    }
  }
});
