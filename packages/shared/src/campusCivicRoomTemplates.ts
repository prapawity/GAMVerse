import type { RoomLayoutZone } from "./roomLayout.js";
import type { StarterPlacement } from "./campusFurnishingTemplates.js";

export const CIVIC_TOWNHALL_PROP_BUDGET_COUNT = 240;
const HALF_TURN_RAD = Math.PI;
const QUARTER_TURN_RAD = Math.PI / 2;
const MEETING_CHAIR_ROW_Z_M = [-3.8, -1.4, 1, 3.4, 5.8];
const MEETING_CHAIR_COLUMN_STEP_M = 1.15;
const MEETING_CENTER_AISLE_HALF_WIDTH_M = 1.8;
/** 10 rows × 2 banks × 10 seats; chairs on the 0.5 m grid with 1 m row pitch (≈1.8 m² per seat in a 20 × 18 m hall). */
const TOWNHALL_ROW_COUNT = 10;
const TOWNHALL_SEATS_PER_BANK = 10;
const TOWNHALL_ROW_STEP_M = 1;
const TOWNHALL_CROSS_AISLE_M = 1;
const TOWNHALL_FIRST_ROW_FROM_NORTH_M = 5.5;
const TOWNHALL_CHAIR_COLUMN_STEP_M = 0.5;
const TOWNHALL_CENTER_AISLE_HALF_WIDTH_M = 1;
const MEETING_STAGE_Z_M = -6;

/** Theatre seating with a clear central aisle and a transverse entrance aisle. */
function audience(rowsM: readonly number[], columnsPerBank: number, centerAisleHalfWidthM: number, columnStepM: number): StarterPlacement[] {
  return rowsM.flatMap((zM, row) => [-1, 1].flatMap(side => Array.from({ length: columnsPerBank }, (_, column) => ({
    key: `audience-${row}-${side}-${column}`, asset: "kit:chair", xM: side * (centerAisleHalfWidthM + column * columnStepM), zM,
  }))));
}

export function campusCivicMeetingPlacements(): StarterPlacement[] {
  return [
    ...audience(MEETING_CHAIR_ROW_Z_M, 5, MEETING_CENTER_AISLE_HALF_WIDTH_M, MEETING_CHAIR_COLUMN_STEP_M),
    { key: "presentation-stage", asset: "office-townhall-stage", xM: 0, zM: MEETING_STAGE_Z_M },
    { key: "presentation-screen", asset: "office-civic-screen", xM: 0, zM: -6.8 },
    { key: "presentation-podium", asset: "office-townhall-podium", xM: 4.5, zM: -6.4 },
    ...[-1, 1].map(side => ({ key: `presentation-plant-${side}`, asset: "kit:pottedplant", xM: side * 8.5, zM: -6.4 })),
    { key: "refreshment-coffee", asset: "kit:kitchencoffeemachine", xM: -8.5, zM: 6.5 },
    { key: "refreshment-bin", asset: "kit:trashcan", xM: 8.5, zM: 6.5 },
  ];
}

/** Two hundred seats in ten rows of twenty, stage against the north wall, welcome desks by the south door. Sized from the zone. */
export function campusTownhallPlacements(zone: RoomLayoutZone, seats = TOWNHALL_ROW_COUNT * TOWNHALL_SEATS_PER_BANK * 2): StarterPlacement[] {
  const rowCount = Math.min(TOWNHALL_ROW_COUNT, Math.max(1, Math.ceil(seats / (TOWNHALL_SEATS_PER_BANK * 2))));
  const northM = -zone.depth / 2;
  const southM = zone.depth / 2;
  const sideM = zone.width / 2;
  const rows = Array.from({ length: rowCount }, (_, row) => northM + TOWNHALL_FIRST_ROW_FROM_NORTH_M + row * TOWNHALL_ROW_STEP_M
    + (row >= TOWNHALL_ROW_COUNT / 2 ? TOWNHALL_CROSS_AISLE_M : 0));
  return [
    ...audience(rows, TOWNHALL_SEATS_PER_BANK, TOWNHALL_CENTER_AISLE_HALF_WIDTH_M, TOWNHALL_CHAIR_COLUMN_STEP_M),
    ...[-3, 3].map((xM, index) => ({ key: `presentation-stage-${index}`, asset: "office-townhall-stage", xM, zM: northM + 2 })),
    { key: "presentation-screen", asset: "office-townhall-screen", xM: 0, zM: northM + 0.6 },
    { key: "presentation-podium", asset: "office-townhall-podium", xM: 0, zM: northM + 4.2 },
    ...[-1, 1].flatMap(side => [
      { key: `presentation-plant-${side}`, asset: "kit:pottedplant", xM: side * (sideM - 1), zM: northM + 1.5 },
      { key: `welcome-desk-${side}`, asset: "kit:desk", xM: side * (sideM - 2.5), zM: southM - 3 },
      { key: `welcome-chair-${side}`, asset: "kit:chairdesk", xM: side * (sideM - 2.5), zM: southM - 1.8 },
      { key: `entry-plant-${side}`, asset: "kit:pottedplant", xM: side * (sideM - 1), zM: southM - 1 },
    ]),
  ];
}

/** A 12 × 14 m lobby, door on the east wall: reception on the west side, two waiting groups, service counter on the north wall. */
export function campusLobbyPlacements(zone: RoomLayoutZone): StarterPlacement[] {
  const deskX_M = -zone.width / 2 + 3.5;
  const northM = -zone.depth / 2 + 0.8;
  return [
    ...[-1.5, 1.5].flatMap((zM, index) => [
      { key: `reception-desk-${index}`, asset: "kit:desk", xM: deskX_M, zM, rotationRad: QUARTER_TURN_RAD },
      { key: `reception-chair-${index}`, asset: "kit:chairdesk", xM: deskX_M - 1.2, zM, rotationRad: -QUARTER_TURN_RAD },
      { key: `reception-laptop-${index}`, asset: "kit:laptop", xM: deskX_M, zM, rotationRad: QUARTER_TURN_RAD, supported: true },
    ]),
    ...[-1, 1].flatMap(side => [
      { key: `waiting-sofa-back-${side}`, asset: "kit:loungesofa", xM: 2, zM: side * 5.2, rotationRad: side < 0 ? HALF_TURN_RAD : 0 },
      { key: `waiting-sofa-front-${side}`, asset: "kit:loungesofa", xM: 2, zM: side * 2.4, rotationRad: side < 0 ? 0 : HALF_TURN_RAD },
      { key: `waiting-table-${side}`, asset: "kit:tablecoffee", xM: 2, zM: side * 3.8 },
      { key: `waiting-lamp-${side}`, asset: "external-pixel-modern-office-pixel-modern-office-floor-lamp-34798ca7", xM: zone.width / 2 - 1, zM: side * 3.8 },
    ]),
    { key: "reception-library", asset: "external-pixel-modern-office-pixel-modern-office-bookshelf-binders-33ed7a74", xM: -2.5, zM: northM },
    // The 1.5 m coffee unit stands a little further in, so it does not cross the north wall.
    { key: "reception-coffee", asset: "kit:kitchencoffeemachine", xM: -1, zM: northM + 0.25 },
    { key: "reception-bin", asset: "kit:trashcan", xM: 0, zM: northM },
    { key: "reception-wayfinding", asset: "office-wayfinding-sign", xM: zone.width / 2 - 1, zM: -1.5 },
    // Ship lobby dressing: rugs under the reception and waiting groups, an info kiosk opposite the sign by the east door,
    // a ship model and banners on the west wall, and a display case and water by the south wall (the north sofa's back must stay reachable).
    { key: "dress-rug-reception", asset: "ship-rug-long", xM: deskX_M, zM: 0, rotationRad: QUARTER_TURN_RAD, collision: false },
    ...[-1, 1].flatMap(side => [
      { key: `dress-rug-waiting-${side}`, asset: "ship-rug-long", xM: 2, zM: side * 3.8, collision: false },
      { key: `dress-banner-${side}`, asset: "ship-banner", xM: -zone.width / 2 + 0.7, zM: side * 3.2 },
    ]),
    { key: "dress-info-kiosk", asset: "ship-info-kiosk", xM: zone.width / 2 - 1, zM: 1.5 },
    { key: "dress-ship-model", asset: "ship-ship-model", xM: -zone.width / 2 + 0.8, zM: 0 },
    { key: "dress-water", asset: "ship-water-dispenser", xM: -3, zM: zone.depth / 2 - 0.8 },
    { key: "dress-display-south", asset: "ship-display-case", xM: -1.5, zM: zone.depth / 2 - 0.8 },
  ];
}
