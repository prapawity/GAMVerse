# Pixel world goal: one sprite art set for 3D and 2.5D

Status: sprites, living props, instanced trees, backdrop, pixel floors and the voxel pipeline are implemented; the full voxel set is being generated. Architecture summary: `PROJECT_DOCS.md` → Pixel props, voxels and finishes.

## Goal

GAMVerse looks like a polished Gather-style pixel office in **both** views, and
runs light on low-end laptops.

- **2.5D (map view):** top-down 3/4 pixel art, like Gather. Crisp, readable, warm.
- **3D view:** the *same* pixel sprites stand in the 3D world (paper-cutout /
  billboard style, like Paper Mario or Octopath-style "2D-HD"), on pixel-textured
  floors and walls. No more low-poly models for props.
- **Generated art:** props, tiles and decor are produced by our own pipeline
  (image generation + automatic cleanup), not rendered from three.js models.
- **Cheap:** one shared texture atlas, instanced quads, fixed budgets.

## Why change

- Props rendered from 3D models look like polygons, and the pixel-art pass on top
  of them (Phase 1 attempt) still looks like a shrunk 3D render.
- Many separate GLTF models cost load time, memory and draw calls. The forest of
  model trees around the map edge is the worst case.

## Art direction (the "style sheet")

| Rule | Value |
| --- | --- |
| Grid | 32 px = 1 m, sprites snap to whole pixels |
| View | top-down 3/4: front face visible, top face foreshortened about 0.6 |
| Light | from top-left, one shade ramp per material (3 to 4 tones) |
| Outline | 1 px, a darker tone of the fill colour, not black |
| Palette | one locked palette (about 48 colours) shared by every sprite |
| Anchor | each sprite stores its ground footprint (w x d in m) and base line |

Every generated asset is checked against this sheet before it ships.

## Asset pipeline (generated, not three.js)

1. **Prompt template per category** (desk, chair, plant, tree, seasonal…) that
   fixes view angle, light and palette words.
2. **Generate** with an image model at a large size.
3. **Clean up automatically** (pure, testable module): remove the background,
   downscale to the 32 px/m grid with nearest-neighbour, snap colours to the
   locked palette, add the 1 px outline, trim, record footprint and anchor.
4. **Review** in an in-app sprite gallery; approved sprites go into
   `packages/client/public/assets/pixel/` with a manifest (`sprites.json`).
5. **Pack** approved sprites into one or a few atlas PNGs at build time.

Owner decisions before step 2: which image model, and that its terms allow use of
the output. Generated art carries a provenance note, like other asset licences.

Floors and walls are drawn by code from the same palette (the procedural
painters in `world/wallFinishTextures.ts` move to the palette and 32 px grid).

## Voxel props (owner decision)

Furniture and other hard-edged props are voxel models carved from four generated orthographic views (front, back, side, top) at 32 voxels per metre, reduced to a 12-colour palette and greedy-meshed. The same model gives real 3D in the 3D view and four rotation sprites for 2D. Organic props (trees, plants) and animated props (screens, steam) stay as sprites.

## Rendering

**2.5D:** draw sprites from the atlas with smoothing off, sorted by base line.
Static layers (floor, walls, still props) are cached per tile chunk and only
redrawn when the map changes.

**3D:**
- Props: one `InstancedMesh` of upright quads per atlas, UV offset per instance,
  alpha-test (no blending, no sorting), Y-axis billboard or fixed facing.
  Hundreds of props become a handful of draw calls.
- Floors and walls: boxes with pixel textures, `NearestFilter`, no mipmap blur.
- Trees at the map edge: instanced billboards, plus a single painted backdrop
  strip past the playable area instead of individual trees far away.
- Shadows: a blob decal per prop instead of real-time shadow maps for props.
- Avatars stay as they are for now (separate goal).

Catalog ids, footprints, collision and saved map positions do not change, so
existing maps keep working. A prop with no sprite yet falls back to today's model.

## Budgets (checked on a mid-range laptop and on Compose)

| Metric | Target |
| --- | --- |
| 3D draw calls, busy office view | under 150 |
| Prop texture memory | under 64 MB |
| First map load, art bytes | under 8 MB |
| 2D frame time | under 4 ms |
| Frame rate | 60 fps desktop, 30 fps low-end |

Measure before and after each phase with `clientRuntimeMetrics`.

## Phases (each one PR, game playable after each)

0. **Clean up the attempt.** Remove the pixel-art pass on model renders
   (`map2d/pixelArtSprite.ts`); keep wall finishes. Record baseline metrics.
1. **Style sheet + cleanup pipeline + atlas format.** Palette file, cleanup module
   with tests, manifest schema, atlas loader for 2D and 3D. Ten hand-picked
   sprites to prove the look in both views.
2. **Trees and nature first** (biggest cost; instancing implemented, backdrop pending): instanced billboard trees and the
   edge backdrop. Expect the largest draw-call drop here.
3. **Office furniture set:** desks, chairs, sofas, shelves, plants.
4. **Pixel floors and walls** on the locked palette in both views.
5. **Decor and seasonal sets**, generated in batches through the gallery.
5b. **Living props** (implemented): sway, steam and screen animations (see above).
5c. **Scale follow-up**: collision radius (done); real-size footprints, finer editor grid, smaller generated rooms, proximity and camera (planned).
6. **Retire model props** that all have sprites; drop their GLTF from the bundle.

## Living props (owner request)

Sprites carry an `animation` tag in `sources.json`; both views read it.

| Tag | Effect | Cost |
| --- | --- | --- |
| `sway` (trees, plants) | top of the sprite bends with wind; per-instance phase | vertex shader in 3D, skew in 2D, no extra textures |
| `steam` (coffee, tea) | 2 to 3 small pixel puffs rising and fading | a few quads, only near the camera |
| `screen` (monitors, TVs) | screen area cycles through a short pixel frame strip | one small strip per sprite, 4 to 8 fps |

Animation runs only on screen and within a distance budget, and stops when the
tab is hidden or reduced motion is on, so idle cost stays near zero.

## Scale (owner request)

People are at most **1.5 m** tall and slim (`characterModelFit.ts`: 1.5 m high,
0.7 m wide, uniform fit so models are not squashed). Props keep real-world sizes
(a desk is about 0.8 m high), so people and furniture now match.

Done: player collision radius is `PLAYER_RADIUS_M` = 0.25 m (`shared/src/playerScale.ts`), shared by
movement, prop clearance and auto travel. Meet rendezvous now also checks that the two meeting points can
walk to each other (the smaller radius exposed plans that put people face to face through a wall).

Room sizes, next and separate: generated rooms are laid out on the editor's 1 m prop grid
(`ROOM_PROP_BLOCK_SIZE_M`) with block-rounded catalog footprints (a 0.4 m chair occupies a 1 m cell), and the
studio, meeting and civic templates are hand-placed in metres around those blocks. Shrinking rooms therefore
needs, in order: real-size catalog footprints (collision already uses model footprints for seats), a finer
editor grid, re-authored room templates, then smaller generator constants (`ROOM_SIZE`, meeting sizes, gaps).
Saved maps keep their coordinates; only newly generated maps get the smaller plan.

## Out of scope

Avatar art, vehicles, and server or persistence changes (none are needed).
