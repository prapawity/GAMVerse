export const CHESS_CELL_M = 3 / 16;
export const CHESS_BOARD_Y_M = 15 / 16;
const BOARD_HALF_M = CHESS_CELL_M * 4;

export function chessSquareAt(xM: number, zM: number): string | null {
  if (xM < -BOARD_HALF_M || xM >= BOARD_HALF_M || zM < -BOARD_HALF_M || zM >= BOARD_HALF_M) return null;
  return `${"abcdefgh"[Math.floor((xM + BOARD_HALF_M) / CHESS_CELL_M)]}${8 - Math.floor((zM + BOARD_HALF_M) / CHESS_CELL_M)}`;
}

export function chessSquarePosition(square: string) {
  return { x: (square.charCodeAt(0) - 97 - 3.5) * CHESS_CELL_M, z: (8 - Number(square[1]) - 3.5) * CHESS_CELL_M };
}

export function shiftChessSquare(square: string, dx: number, dz: number): string {
  const file = Math.max(0, Math.min(7, square.charCodeAt(0) - 97 + dx));
  const rank = Math.max(1, Math.min(8, Number(square[1]) - dz));
  return `${"abcdefgh"[file]}${rank}`;
}
