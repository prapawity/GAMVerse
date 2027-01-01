export const INITIAL_CHESS_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w";
export function fenSquares(fen: string): string[] {
  return fen
    .split(" ")[0]!
    .split("/")
    .flatMap((row) =>
      [...row].flatMap((piece) => (/[1-8]/.test(piece) ? Array<string>(Number(piece)).fill("") : [piece])),
    );
}
