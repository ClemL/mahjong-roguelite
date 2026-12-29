import { describe, expect, it } from "vitest";
import { type CoachTable, bestThrow, readyOn, readyWithout, tilesFromReady } from "../coach";
import { DEFAULT_RULES, halfShare } from "../rules";
import { scoreHand } from "../scoring";
import type { Seat, Tile, TileCode } from "../tiles";

let serial = 0;
const tile = (code: TileCode): Tile => ({ id: `${code}#${serial++}`, code });
const tiles = (codes: string): Tile[] => codes.split(" ").map((c) => tile(c as TileCode));

/** 123m 456m 789p, a red dragon pair, and 4-5 of dots: wins on 3 or 6 of dots. */
const TWO_SIDED = "m1 m2 m3 m4 m5 m6 p7 p8 p9 dr dr p4 p5";

/** The player as East, with nothing thrown but what is given. */
function table(change: Partial<CoachTable> = {}, thrown: Partial<Record<Seat, string>> = {}): CoachTable {
  return {
    seat: 0,
    players: ([0, 1, 2, 3] as Seat[]).map((seat) => ({ seat, melds: [], flowers: [], discards: thrown[seat] ? tiles(thrown[seat]!) : [] })),
    dealer: 0,
    roundWind: "we",
    config: { ...DEFAULT_RULES, minFaan: 1, sacredDiscard: false },
    ...change,
  };
}

describe("the coach", () => {
  it("throws the tile that leaves the hand ready, and says what for", () => {
    const hand = tiles(`${TWO_SIDED} ww`);
    const best = bestThrow(table({}, { 1: "p3 p6" }), hand)!;
    expect(best.tile.code).toBe("ww");
    expect(best.ready.waits.map((w) => [w.code, w.left])).toEqual([["p3", 3], ["p6", 3]]);
    expect(best.ready.live).toBe(6);
  });

  it("promises what the table would pay", () => {
    const at = table();
    const hand = tiles(TWO_SIDED);
    const ready = readyOn(at, hand)!;
    const win = (selfDrawn: boolean) =>
      scoreHand({
        concealed: [...hand, tile("p3")], melds: [], flowers: [], winningTile: "p3", seat: 0, dealer: 0, roundWind: "we",
        selfDrawn, robbingKong: false, onKongReplacement: false, onLastTile: false, config: at.config,
      })!;
    const thrown = win(false);
    expect(ready.faan![1]).toBe(thrown.scoredFaan);
    expect(ready.chips).toEqual({ thrown: thrown.value + 2 * halfShare(thrown.value), drawn: win(true).value * 3 });
  });

  it("counts an upgrade, and says so when a hand is worth too little to win with", () => {
    const hand = tiles(TWO_SIDED);
    const config = { ...DEFAULT_RULES, minFaan: 4, sacredDiscard: false };
    const poor = readyOn(table({ config }), hand)!;
    expect([poor.faan, poor.chips]).toEqual([null, null]);
    expect(poor.live).toBe(8);
    const plain = readyOn(table(), hand)!;
    expect(readyOn(table({ upgrades: ["redDragon"] }), hand)!.faan![0]).toBeGreaterThan(plain.faan![0]);
  });

  it("leaves a tile you threw to your own draw, where the table plays sacred discard", () => {
    const config = { ...DEFAULT_RULES, minFaan: 1, sacredDiscard: true };
    const ready = readyOn(table({ config }, { 0: "p3" }), tiles("m1 m2 m3 m4 m5 m6 p7 p8 p9 dr dr p1 p2"))!;
    expect(ready.chips!.thrown).toBeNull();
    expect(ready.chips!.drawn).toBeGreaterThan(0);
  });

  it("counts the tile being thrown as gone, and has nothing to say of a hand no throw makes ready", () => {
    const hand = tiles(`${TWO_SIDED} p3`);
    const three = hand.at(-1)!;
    expect(readyWithout(table(), hand, three.id)!.waits.find((w) => w.code === "p3")!.left).toBe(3);
    expect(readyWithout(table(), hand, "no such tile")).toBeNull();
    const far = tiles("m1 m4 m7 p1 p4 p7 s1 s4 s7 we ws ww wn dr");
    expect(bestThrow(table(), far)).toBeNull();
    expect(tilesFromReady(far, [])).toBeGreaterThan(3);
  });
});
