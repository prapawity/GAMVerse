// Every drivable transporter: label and model size at the game's drive scale (all are VEHICLE_MODEL_LENGTH_M long).
// The client draws each one from its own box model (client/src/assets/boxModels/transporterBoxModels.ts).
export type Transporter = { id: string; label: string; widthM: number; heightM: number };

export const TRANSPORTERS = [
  { id: "mount-horse", label: "Horse", widthM: 0.9, heightM: 1.65 },
  { id: "mount-raptor", label: "Raptor", widthM: 0.85, heightM: 1.6 },
  { id: "mount-triceratops", label: "Triceratops", widthM: 1.35, heightM: 1.42 },
  { id: "mount-rex", label: "T-rex", widthM: 1.1, heightM: 1.8 },
  { id: "mount-stegosaurus", label: "Stegosaurus", widthM: 1.2, heightM: 1.56 },
  { id: "mount-elk", label: "Elk", widthM: 1, heightM: 1.97 },
  { id: "mount-bison", label: "Bison", widthM: 1.35, heightM: 1.45 },
  { id: "mount-tiger", label: "Tiger", widthM: 1, heightM: 1.32 },
  { id: "mount-wolf", label: "Wolf", widthM: 0.9, heightM: 1.33 },
  { id: "mount-bear", label: "Bear", widthM: 1.25, heightM: 1.5 },
  { id: "mount-boar", label: "Boar", widthM: 1, heightM: 1.21 },
  { id: "mount-rhino", label: "Rhino", widthM: 1.35, heightM: 1.39 },
  { id: "mount-elephant", label: "Elephant", widthM: 1.45, heightM: 1.7 },
  { id: "mount-camel", label: "Camel", widthM: 1, heightM: 1.9 },
  { id: "mount-ostrich", label: "Ostrich", widthM: 0.8, heightM: 1.96 },
  { id: "mount-panda", label: "Panda", widthM: 1.2, heightM: 1.5 },
  { id: "mount-fox", label: "Fox", widthM: 0.9, heightM: 1.31 },
  { id: "mount-dragon", label: "Dragon", widthM: 1.45, heightM: 1.75 },
  { id: "mount-griffin", label: "Griffin", widthM: 1.35, heightM: 1.72 },
  { id: "mount-unicorn", label: "Unicorn", widthM: 0.95, heightM: 1.86 },
] as const satisfies readonly Transporter[];

const mountIds = new Set<string>(TRANSPORTERS.map(mount => mount.id));
export const isCreatureMount = (id: string): id is typeof TRANSPORTERS[number]["id"] => mountIds.has(id);

/** Kept only to read and draw vehicles already placed in saved offices. */
export const LEGACY_TRANSPORTERS: readonly Transporter[] = [
  { id: "car-sedan", label: "Hover sedan", widthM: 1.2, heightM: 0.75 },
  { id: "car-hatchback-sports", label: "Sports hatchback", widthM: 1.1, heightM: 0.7 },
  { id: "car-taxi", label: "Taxi", widthM: 1.2, heightM: 0.85 },
  { id: "car-kart-oopi", label: "Kart", widthM: 1.1, heightM: 0.55 },
  { id: "vehicle-speedster", label: "Speedster", widthM: 1.2, heightM: 0.55 },
  { id: "vehicle-racer", label: "Racer", widthM: 1.2, heightM: 0.6 },
  { id: "vehicle-suv", label: "Hover SUV", widthM: 1.3, heightM: 1.0 },
  { id: "vehicle-monster-truck", label: "Big-foot hauler", widthM: 1.5, heightM: 1.25 },
  { id: "vehicle-truck", label: "Cargo hauler", widthM: 1.3, heightM: 1.1 },
  { id: "kenney-editor-car-kit-ambulance", label: "Ambulance", widthM: 1.2, heightM: 1.1 },
  { id: "kenney-editor-car-kit-delivery-flat", label: "Flatbed delivery", widthM: 1.2, heightM: 0.85 },
  { id: "kenney-editor-car-kit-delivery", label: "Delivery van", widthM: 1.2, heightM: 1.1 },
  { id: "kenney-editor-car-kit-firetruck", label: "Fire truck", widthM: 1.25, heightM: 1.15 },
  { id: "kenney-editor-car-kit-garbage-truck", label: "Recycling truck", widthM: 1.25, heightM: 1.15 },
  { id: "kenney-editor-car-kit-police", label: "Patrol car", widthM: 1.2, heightM: 0.85 },
  { id: "kenney-editor-car-kit-race-future", label: "Future racer", widthM: 1.15, heightM: 0.5 },
  { id: "kenney-editor-car-kit-race", label: "Race car", widthM: 1.2, heightM: 0.55 },
  { id: "kenney-editor-car-kit-sedan-sports", label: "Sports sedan", widthM: 1.15, heightM: 0.7 },
  { id: "kenney-editor-car-kit-suv-luxury", label: "Luxury SUV", widthM: 1.3, heightM: 1.0 },
  { id: "kenney-editor-car-kit-suv", label: "Family SUV", widthM: 1.3, heightM: 1.0 },
  { id: "kenney-editor-car-kit-tractor-police", label: "Patrol rover", widthM: 1.3, heightM: 1.05 },
  { id: "kenney-editor-car-kit-tractor-shovel", label: "Loader", widthM: 1.45, heightM: 1.1 },
  { id: "kenney-editor-car-kit-tractor", label: "Tractor", widthM: 1.3, heightM: 1.05 },
  { id: "kenney-editor-car-kit-truck-flat", label: "Flatbed truck", widthM: 1.25, heightM: 0.95 },
  { id: "kenney-editor-car-kit-truck", label: "Box truck", widthM: 1.25, heightM: 1.15 },
  { id: "kenney-editor-car-kit-van", label: "Camper van", widthM: 1.2, heightM: 1.1 },
  { id: "transport-hover-bike", label: "Hover bike", widthM: 0.6, heightM: 0.75 },
  { id: "transport-mini-bus", label: "Mini bus", widthM: 1.3, heightM: 1.25 },
  { id: "transport-saucer", label: "Saucer", widthM: 1.6, heightM: 0.8 },
  { id: "transport-scooter", label: "Scooter", widthM: 0.5, heightM: 0.9 },
  { id: "transport-airplane", label: "Hover airplane", widthM: 1.8, heightM: 0.85 },
  { id: "transport-helicopter", label: "Hover helicopter", widthM: 1.8, heightM: 1.05 },
  { id: "transport-shuttle", label: "Space shuttle", widthM: 1.4, heightM: 0.9 },
  { id: "transport-starfighter", label: "Starfighter", widthM: 1.7, heightM: 0.7 },
  { id: "transport-airship", label: "Airship", widthM: 1.4, heightM: 1.25 },
];
