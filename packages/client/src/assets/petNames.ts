/** Names that the ids do not tell: colours, serial numbers, and animals that share a name with a monster. */
const NAMES: Readonly<Record<string, string>> = {
  "animal-hog": "Red hog", "animal-polar": "Polar bear", "animal-fish": "Clownfish", "gobkit-pet-animal-red": "Red panda", "gobkit-pet-animalb-blue": "Blue frog", "gobkit-pet-animalb-bee": "Honeybee", "gobkit-pet-animalb-fugu": "Pufferfish",
  "gobkit-pet-animal006-fox": "Snow fox", "gobkit-pet-animal006-elephant": "Baby elephant", "gobkit-pet-animal006-lion": "Dark lion", "gobkit-pet-animal006-bluetang": "Blue tang",
  "gobkit-pet-farm-pig": "Muddy pig", "gobkit-pet-farm-spottedpig": "Spotted pig", "gobkit-pet-farm-blacksheep": "Black sheep", "gobkit-pet-farm-highlandcow": "Highland cow", "gobkit-pet-farm-holsteincow": "Holstein cow",
  "gobkit-pet-dino-trex": "T-rex", "gobkit-pet-bird-penguin": "Crested penguin", "quaternius-monster-alien-tall": "Tall alien", "quaternius-monster-bat": "Monster bat", "quaternius-monster-bee": "Monster bee", "quaternius-monster-chicken": "Hen",
  "quaternius-monster-crab": "Monster crab", "quaternius-monster-deer": "Moon deer", "quaternius-monster-panda": "Monster panda", "quaternius-monster-penguin": "Ice penguin", "quaternius-monster-pig": "Winged pig",
  "gobkit-pet-minion-a01": "Leaf sprite", "gobkit-pet-minion-a02": "Autumn sprite", "gobkit-pet-minion-b01": "Horned imp", "gobkit-pet-minion-b02": "Finned imp",
  "gobkit-pet-minion-c01": "Pink slime", "gobkit-pet-minion-c02": "Blue slime", "gobkit-pet-minion-d01": "Moss golem", "gobkit-pet-minion-d02": "Crystal golem",
};
const PACK = /^(pet-|animal-|quaternius-monster-|gobkit-pet-(?:animal006-|animalb-|animal-|dino-|bird-|farm-)?)/;

export function petLabel(id: string): string {
  const words = id.replace(PACK, "").replaceAll("-", " ");
  return NAMES[id] ?? words.charAt(0).toUpperCase() + words.slice(1);
}
