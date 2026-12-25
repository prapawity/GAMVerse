import type { ArtModelDef } from "../artModelTypes.js";
import { ARCADE_MODELS } from "./funArcade.js";
import { GYM_MODELS } from "./funGym.js";
import { HOBBY_MODELS } from "./funHobby.js";
import { MUSIC_MODELS } from "./funMusic.js";
import { PARTY_MODELS } from "./funParty.js";
import { PET_MODELS } from "./funPets.js";
import { SEASON_MODELS } from "./funSeasons.js";
import { TABLE_GAME_MODELS } from "./funTableGames.js";
import { TOY_MODELS } from "./funToys.js";
import { TRAVEL_MODELS } from "./funTravel.js";

// Games, music, sport, hobbies, pets, toys and everything for parties and seasons.
export const FUN_MODELS: readonly ArtModelDef[] = [
  ...TABLE_GAME_MODELS,
  ...ARCADE_MODELS,
  ...MUSIC_MODELS,
  ...GYM_MODELS,
  ...HOBBY_MODELS,
  ...PET_MODELS,
  ...TOY_MODELS,
  ...PARTY_MODELS,
  ...SEASON_MODELS,
  ...TRAVEL_MODELS,
];
