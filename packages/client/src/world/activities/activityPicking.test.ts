import test from "node:test";
import assert from "node:assert/strict";
import { chessSquareAt, chessSquarePosition, shiftChessSquare } from "./activityPicking";

test("physical board squares round trip through their world positions", () => {
  for (const file of "abcdefgh")
    for (let rank = 1; rank <= 8; rank++) {
      const square = `${file}${rank}`,
        position = chessSquarePosition(square);
      assert.equal(chessSquareAt(position.x, position.z), square);
    }
  assert.equal(chessSquareAt(0.8, 0), null);
  assert.equal(shiftChessSquare("a8", -1, -1), "a8");
  assert.equal(shiftChessSquare("e2", 1, -1), "f3");
});
