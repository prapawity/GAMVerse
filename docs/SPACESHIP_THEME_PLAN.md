# Spaceship theme plan

GAMVerse's office is a crewed generation ship drifting in deep space: people live and work aboard. This plan reskins the
existing campus. Layout, collision, persistence and the road network are unchanged, so saved offices keep working.
The art direction is original: no film, game or franchise likenesses.

| Campus element | On the ship |
| --- | --- |
| Sky and forest backdrop | Starfield with a distant planet and nebula, seen through the hull |
| Grass and verges | Metal deck plating with guide lights |
| Roads | Transit corridors (lit floor lanes), cars become hover carts |
| Trees and roadside planting | Hydroponic planters |
| Park lot | Garden dome: glass dome floor, planters, pond as a water tank |
| Football field | Sports deck |
| Room walls and floors | New `hull` wall finish and deck floor finishes |
| Street lights, poles, bins | Light pylons, conduit pylons, recycler units |

## Phase A — space around the ship (done)
Painted equirectangular starfield with nebulae and a planet as the 3D scene background (`world/spaceBackdrop.ts`, no
geometry); a tiled star pattern outside the 2D map; outdoor ground is deck plating in both views; the forest backdrop is
replaced by a hull bulwark with a guide-light strip and a hull slab under the deck (`world/hullRim.ts`).

## Phase B — corridors and decks (done)
Done: corridors use `SHIP_PALETTE` (steel floor, edge trim, cyan guide lights) in both views; a glass garden dome over
the park lot and a light frame over the sports deck (`world/shipDomes.ts`, no collision, ignores raycasts).
Garden beds, paths and a water tank under the dome, and a turf sports deck with lines, are drawn from the saved lot
sizes (`world/shipCivicLots.ts`); the fixed-coordinate `civicParkSurface.ts` was removed. The hull rim, domes and lots
are offset to the 3D scene origin (the map's north-west corner).

## Phase C — props (done)
Trees, bushes, flower beds and planters regenerated as hydroponic planters; street light → deck light pylon; park bin →
recycler; cars and trucks render as generated voxel hover carts and haulers (`getVehicleModel` prefers a voxel entry).
Regenerate outdoor sprites and voxels (planters, pylons, hover carts) through the pixel-sprite pipeline under the
same catalog asset ids, so no saved prop changes.

## Phase D — rooms (done)
`hull` (steel bulkhead with a cyan stripe) and `panel` (white cabin panels) wall finishes and a `deck` floor; defaults:
panels in studios, meeting rooms and the lounge, hull in the lobby, Town Hall, cafeteria and outside rooms, tile in
restrooms. Saved walls with a stored finish keep it.
`hull` and `panel` wall finishes, deck floor finishes, and these as the defaults for new offices.

Each phase is one PR and leaves the game playable.

## Phase E — polish after the first browser pass

- Done: eight vehicles instead of twenty; shared team alleys are laid once; generated walls use ship finishes only (no
  house-style accent wall models); private rooms glaze their entrance wall; the hull rim carries 7 m ribs and viewport
  glass; studios hold nine pieces (the L-desk carries its own monitor); flat props (screens, mirrors, pictures,
  planters, kitchen fronts) keep their rotation in 3D instead of turning to the camera (`facing: "fixed"`); vehicle and
  chair voxel views regenerated with stricter elevation prompts.
- Next: a 2D art pass. The 2D map mixes generated sprites, voxel renders and procedural floors/walls/roads, and does
  not yet match Gather's cohesive top-down pixel look (wall tops and faces, floor tiles, soft shadows, one palette).

## Phase F — ship silhouette and 2D art pass (started)

- Done: `world/shipHull.ts` gives the deck a long hull: tapered bow with a lit bridge past the east edge, stern block
  with three glowing engines past the west edge, side sponsons and four armour layers stepping inward under the deck.
- Done (2D): one dark ship-trim colour on every wall top with a cyan edge line; round props (lamps, bins, pots,
  coffee table, water cooler) use the generated pixel art instead of voxel renders; seats, beds, desks and vehicles keep
  their four-way voxel renders.
- Done (2D): warm timber studio floors, roads drawn as one merged network, room labels only when zoomed in.
- Done (cleanup): third-party source packs and copy scripts removed; runtime models replaced by generated art removed;
  the house-style building components hidden from the editor; generated room walls never use wall models.
- Done (2D): ship sliding doors (steel panel, cyan frame); every generated pixel sprite gets the same 1 px darker outline
  as the voxel renders; all sprites share the ground shadow. Vertical walls stay top-only, as in Gather's top-down view.
