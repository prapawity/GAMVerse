/** How finely the land of a village is drawn. A map holds a limited number of floors and objects, so the more people a company has, the fewer and larger are the pieces of its lanes, banks and woods. Rooms and desks do not depend on it. */
export type Detail = {
  /** Width of the strips of a terrace, in metres. */
  stripM: number;
  /** Where a way bends it is laid in round pieces: how far apart in metres, and how much longer than wide. Without them one piece lies in every bend. */
  bend: { step: number; long: number } | null;
  /** So many neighbours in a row have the lane at the same place. */
  levelFor: number;
  /** Round pieces of the river banks, and the pieces of water under them, in metres. */
  bank: { long: number; step: number }; waterM: number; /** Part of the shore with a beach. */ beaches: number;
  /** Pieces of the forest floor; one mound, and one small place in the wood, for so many metres. */
  forestM: { least: number; most: number }; moundEveryM: number; woodPlaceEveryM: number;
  /** One garden, and one small green, for so many teams; the most gardens beside the square. */
  teamsPerPark: number; teamsPerGreen: number; squareGardens: number;
  /** A trail runs through every gap between two houses, or only through some of them. */
  trailEvery: number; /** The smallest free width at the end of a row that becomes a scene in the wood, in metres. */ gladeFromM: number;
  /** Cobbles along the middle of the avenue and round places at the ends of lanes. */
  fineWays: boolean;
  /** Metres between lamps beside lanes; hedges along houses, pots in the gaps between them and scenes along the river walk, or only a few trees. */
  lampEveryM: number; planted: boolean;
  /** Objects that the wood gets at least. */ woodLeast: number;
  /** Share of the metres by which a place makes the village wider or deeper that counts against it. For the desks of a small company a short walk counts more, for all others a compact village, which needs less wood around it. */
  growth: { desks: number; others: number };
};

const FINE: Detail = { stripM: 1.5, bend: { step: 0.9, long: 1.35 }, levelFor: 1, bank: { long: 5.4, step: 1.7 }, waterM: 5, beaches: 0.42, forestM: { least: 7, most: 13 }, moundEveryM: 24, woodPlaceEveryM: 24, teamsPerPark: 5, teamsPerGreen: 5, squareGardens: 8, trailEvery: 1, gladeFromM: 8, fineWays: true, lampEveryM: 10, planted: true, woodLeast: 0, growth: { desks: 0.15, others: 1.5 } };
const PLAIN: Detail = { ...FINE, stripM: 3, bend: { step: 1.6, long: 1.9 }, bank: { long: 7.6, step: 2.7 }, waterM: 8, beaches: 0.3, forestM: { least: 16, most: 26 }, moundEveryM: 36, woodPlaceEveryM: 40, teamsPerPark: 8, teamsPerGreen: 7, squareGardens: 6, growth: { desks: 0.5, others: 1.5 } };
const SPARSE: Detail = { ...PLAIN, stripM: 6, bend: null, levelFor: 5, bank: { long: 18, step: 7 }, waterM: 14, beaches: 0.12, forestM: { least: 46, most: 70 }, moundEveryM: 90, woodPlaceEveryM: 90, teamsPerPark: 16, teamsPerGreen: 14, squareGardens: 4, trailEvery: 3, gladeFromM: 60, fineWays: false, lampEveryM: 26, planted: false, woodLeast: 700, growth: { desks: 0.8, others: 1.5 } };
const PLAIN_FROM_PEOPLE = 180, SPARSE_FROM_PEOPLE = 380;

export const detailFor = (people: number): Detail => people < PLAIN_FROM_PEOPLE ? FINE : people < SPARSE_FROM_PEOPLE ? PLAIN : SPARSE;
