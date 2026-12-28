/** How finely the land of a village is drawn. A map holds a limited number of floors and objects, so the more people a company has, the fewer and larger are the pieces of its lanes, banks and woods. Rooms and desks do not depend on it. */
export type Detail = {
  /** The rows in the north lie on a hill. Without it the main street is the only high ground, a long low ridge, because the server compares everything that lies on a hill. */
  hill: boolean;
  /** Width of the strips of a terrace, in metres. */
  stripM: number;
  /** Where a way bends it is laid in round pieces: how far apart in metres, and how much longer than wide. Without them one piece lies in every bend. */
  bend: { step: number; long: number } | null;
  /** So many neighbours in a row have the lane at the same place. */
  levelFor: number;
  /** The long round pieces of the river, and how far apart they lie, in metres. */
  water: { long: number; step: number }; /** Part of the shore with a beach. */ beaches: number;
  /** A patch of moss, a mound, and a small place in the wood, for so many metres. */
  mossEveryM: number; moundEveryM: number; woodPlaceEveryM: number;
  /** One garden, and one small green, for so many teams; the most gardens beside the square. */
  teamsPerPark: number; teamsPerGreen: number; squareGardens: number;
  /** A trail runs through every gap between two houses, or only through some of them. */
  trailEvery: number; /** The smallest free width at the end of a row that becomes a scene in the wood, in metres. */ gladeFromM: number;
  /** Cobbles along the middle of the avenue and round places at the ends of lanes. */
  fineWays: boolean;
  /** A whole wood around the village; without it the map holds groves this many metres apart, with meadows between them. */
  grovesApartM: number | null;
  /** Metres between lamps beside lanes; hedges along houses, pots in the gaps between them and scenes along the river walk, or only a few trees. */
  lampEveryM: number; planted: boolean;
  /** Objects that the wood gets at least. */ woodLeast: number;
  /** Share of the metres by which a place makes the village wider or deeper that counts against it. For the desks of a small company a short walk counts more, for all others a compact village, which needs less wood around it. */
  growth: { desks: number; others: number };
};

const FINE: Detail = { hill: true, stripM: 1.5, bend: { step: 1.6, long: 1.75 }, levelFor: 1, water: { long: 9, step: 3.5 }, beaches: 0.42, mossEveryM: 11, moundEveryM: 24, woodPlaceEveryM: 24, teamsPerPark: 5, teamsPerGreen: 4, squareGardens: 8, trailEvery: 1, gladeFromM: 8, fineWays: true, grovesApartM: null, lampEveryM: 10, planted: true, woodLeast: 0, growth: { desks: 0.15, others: 1.5 } };
const PLAIN: Detail = { ...FINE, stripM: 1.5, bend: { step: 4.2, long: 2.8 }, water: { long: 18, step: 7 }, beaches: 0.2, mossEveryM: 25, moundEveryM: 90, woodPlaceEveryM: 40, teamsPerPark: 10, teamsPerGreen: 12, squareGardens: 6, growth: { desks: 0.5, others: 1.5 } };
const SPARSE: Detail = { ...PLAIN, hill: false, stripM: 3, bend: null, levelFor: 5, water: { long: 20, step: 8 }, beaches: 0.12, mossEveryM: 24, moundEveryM: 90, woodPlaceEveryM: 90, teamsPerPark: 16, teamsPerGreen: 14, squareGardens: 4, trailEvery: 3, gladeFromM: 60, fineWays: false, grovesApartM: 27, lampEveryM: 26, planted: false, woodLeast: 700, growth: { desks: 0.8, others: 1.5 } };
/** The same land without the hill, for more rows than the server likes to compare on it. */
const LOW: Detail = { ...PLAIN, hill: false };
/** Then groves instead of a whole wood. */
const RIDGE: Detail = { ...LOW, grovesApartM: 17 };
/** The work of the server grows with the houses as well as with the people, so both decide. */
const MOST = { fine: { people: 110, teams: 10 }, plain: { people: 195, teams: 17 }, low: { people: 240, teams: 20 }, ridge: { people: 379, teams: 45 } } as const;

export function detailFor(people: number, teams: number, teamRooms = false): Detail {
  const fits = (most: { people: number; teams: number }) => people <= most.people && teams <= most.teams;
  // Deeper lots lengthen banks and terraces. Use longer river pieces and a single ridge sooner.
  if (teamRooms) return fits(MOST.fine) ? PLAIN : fits(MOST.ridge) ? RIDGE : SPARSE;
  return fits(MOST.fine) ? FINE : fits(MOST.plain) ? PLAIN : fits(MOST.low) ? LOW : fits(MOST.ridge) ? RIDGE : SPARSE;
}
