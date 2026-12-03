/**
 * New offices furnish with the ship prop set (PROJECT_DOCS.md, Spaceship theme). Each older asset the campus templates
 * name maps to a ship prop with the same editor-grid footprint, collision and placement class, so every template layout,
 * seat anchor and clearance rule stays valid. Assets without a same-footprint ship prop keep their generated art.
 */
export const SHIP_STARTER_SUBSTITUTES: Readonly<Record<string, string>> = {
  "kit:chair": "ship-dining-chair",
  "kit:pottedplant": "ship-plant-small",
  "quaternius-sushi-plant-2": "ship-plant-small",
  "kit:plantsmall1": "ship-hydro-shrub",
  "kit:kitchencabinet": "ship-counter",
  "external-pixel-modern-office-pixel-modern-office-water-cooler-33f143d4": "ship-water-dispenser",
  "external-cozy-home-interiors-cozy-home-interiors-sofa-three-seat-8d2d33f9": "ship-lounge-sofa",
  "kit:benchcushionlow": "ship-waiting-sofa",
  "external-city-park-and-playground-33675": "ship-recycler",
  "external-pixel-modern-office-pixel-modern-office-floor-tile-carpet-01352f6c": "ship-rug-round",
};

/** The asset a new office places for a template's asset. */
export const shipAsset = (asset: string): string => SHIP_STARTER_SUBSTITUTES[asset] ?? asset;
