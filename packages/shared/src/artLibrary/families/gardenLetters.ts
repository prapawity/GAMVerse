import type { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";

/** The few capital letters that signs in this area need, five rows of three cubes, top row first. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  C: [".##", "#..", "#..", "#..", ".##"],
  E: ["###", "#..", "##.", "#..", "###"],
  F: ["###", "#..", "##.", "#..", "#.."],
  M: ["#.#", "###", "###", "#.#", "#.#"],
  U: ["#.#", "#.#", "#.#", "#.#", "###"],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."],
};
const ROWS = 5, COLUMNS = 3;

/** Writes a short word on the front of a sign; (x, y) is its lower left corner and `size` the cubes per dot. */
export function paintLetters(grid: ArtGrid, word: string, x: number, y: number, z: number, colour: Rgb, size = 1): void {
  [...word].forEach((letter, index) =>
    LETTERS[letter]?.forEach((row, fromTop) =>
      [...row].forEach((dot, column) => {
        if (dot === "#")
          grid.box(x + (index * (COLUMNS + 1) + column) * size, y + (ROWS - 1 - fromTop) * size, z, size, size, 1, colour);
      }),
    ),
  );
}
