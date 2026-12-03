# Room scale plan

People are 1.3–1.5 m tall (`PLAYER_HEIGHT_M`, `PLAYER_MIN_HEIGHT_M`) with a 0.25 m collision radius, so rooms sized for the
old avatars feel empty. The owner chose the "airier" targets below. The generator only shapes **new** offices; saved maps
keep their geometry.

| Room | Target |
| --- | --- |
| Private studio | 6 × 6 m |
| Team meeting | ≈ 3 m² per seat |
| Town Hall | ≈ 1.5 m² per seat |
| Restroom | 8 × 6 m |
| Roads | 6 m |

## Phase 1 — private studios (done)

- `STUDIO_SIZE_M = 6` in `campusPrivateRoomTemplate.ts`; new studio layouts (desk, single bed, kitchen, storage) keep the
  north–south entrance aisle clear.
- Generator and compact plan use the studio size. Compact maps never shrink below the civic row (224 m) and a team
  never gets more room columns than people.
- Team meeting rooms of 32 m or wider (a 4-column slot) use the full conference/lounge template, with narrower islands and
  carpets below 40 m so ground coverage stays 25–36 %.

## Phase 2 — civic buildings and map size (done)

- Town Hall 20 × 18 m: 200 seats in ten rows of twenty on the 0.5 m grid (≈1.8 m² per seat); stage, screen and
  decor are placed from the zone size.
- Restroom 8 × 6 m (`RESTROOM_WIDTH_M`/`RESTROOM_DEPTH_M`): four stalls, a three-basin vanity, plant and bin by the door.
- Lobby 12 × 14 m with reception, two waiting groups and a service counter.
- Team cross streets moved in to z = ±16 m; park and field lots are 22 m deep. The narrowest compact map is 170 m
  (a 30 m park and a 40 m field still fit). Ten teams of fifteen went from 224 × 260 m to 184 × 192 m.
- Not yet: team meeting rooms still use the 20 m-deep conference/lounge template (Phase 2b), and the sparse layout used
  for other team counts keeps its fixed coordinates.

## Phase 2c — fewer roads, seats from headcount (done)

- Team rows pair up: facing rows share an alley, back-to-back rows share a wall (`teamRowOffsetM`).
- Compact maps drop the outer edge street; meeting rooms back onto the hull with a 2 m verge.
- Teams get at least four studio columns (32 m meeting rooms).
- The Town Hall seats everyone in rows of twenty; a team meeting room seats its team, four chairs per row.
- Ten teams of fifteen: 184 × 164 m, roads 45 % of the map (was 54 %).

## Phase 3 — roads (done for compact maps)

- Avenues 6 m, one shared 4 m alley between neighbouring teams, 2 m verges at the hull.
- The compact plan prefers column counts that fill every row (15 people → 5 × 3).
- Ten teams of fifteen: 190 × 134 m, roads 38 % (was 54 %).

## Phase 3c — shallow team meeting rooms (done)

Compact maps give each team a 12 m-deep meeting room (`campusShallowTeamMeetingPlacements`): two conference islands
along the room, screen and podium on the far wall, refreshment counter and one sofa on the door wall. Ten teams of
fifteen: 190 × 118 m.

## Phase 3b — sparse layout roads

Narrow avenues and ring streets to 6 m in `campusLoopRoads.ts`, then re-check vehicle parking, traffic lights and
roadside props.
