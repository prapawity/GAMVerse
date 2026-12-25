/** Longest English word that fits in one of three tiles, letters. */
const LONGEST_IN_THREE = 10;
/** Tiles in a row where little height asks for three: two when a word would be broken in the middle. Thai breaks between its words by itself. */
export const tileColumns = (names: readonly string[], dense: boolean): 2 | 3 =>
  dense && !names.some((name) => (name.match(/[A-Za-z'’]+/g) ?? []).some((word) => word.length > LONGEST_IN_THREE)) ? 3 : 2;
