import { describe, expect, it } from "vitest";
import { DEFAULT_RULES } from "../rules";
import { type WinContext, scoreHand } from "../scoring";
import { type Seat, type Tile, type TileCode, seatWind } from "../tiles";

let uid = 0;
const tiles = (spec: string): Tile[] => spec.split(" ").map((code) => ({ id: `${code}#${uid++}`, code: code as TileCode }));

const keys = (change: Partial<WinContext>) => {
  const concealed = tiles("ws ws ws m1 m2 m3 p4 p5 p6 s7 s8 s9 m5 m5");
  const score = scoreHand({
    concealed,
    melds: [],
    flowers: [],
    winningTile: "m5",
    seat: 0,
    roundWind: "ww",
    selfDrawn: false,
    robbingKong: false,
    onKongReplacement: false,
    onLastTile: false,
    config: { ...DEFAULT_RULES, minFaan: 0 },
    ...change,
  });
  return score!.patterns.map((p) => p.key);
};

describe("the winds going round with the deal", () => {
  it("makes the dealer East, and the rest South, West and North from their right", () => {
    for (const dealer of [0, 1, 2, 3] as Seat[]) {
      const winds = [0, 1, 2, 3].map((i) => seatWind(((dealer + i) % 4) as Seat, dealer));
      expect(winds).toEqual(["we", "ws", "ww", "wn"]);
    }
  });

  it("scores a triplet of the wind the player sits at this hand, not the one they opened with", () => {
    // With the last seat dealing, the player is South.
    expect(keys({ dealer: 3 })).toContain("seatWind");
    expect(keys({ dealer: 0 })).not.toContain("seatWind");
  });
});
