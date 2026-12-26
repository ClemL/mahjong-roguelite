import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  BIG_FISH_FAAN,
  CHOW_HOUND_CHOWS,
  type Earned,
  FLOWER_GARDEN_FLOWERS,
  HAT_TRICK_WINS,
  PUNG_FU_PUNGS,
  QUICK_DRAW_TURNS,
  newlyEarned,
} from "../achievements";
import { type GameState, type HandRecord, createGame, endGame } from "../engine";
import { emptyStats } from "../gameStats";
import type { Seat } from "../tiles";

const KRIS = { seat: 0 as Seat, name: "Kris", round: 2 };

function game(): GameState {
  return createGame({ seed: 11 });
}

function won(winner: Seat, faan: number, selfDrawn = false): HandRecord {
  return {
    handNumber: 1,
    roundWind: "we",
    dealer: 0,
    type: "win",
    winner,
    from: selfDrawn ? null : (((winner + 1) % 4) as Seat),
    faan,
    value: 8,
    payments: [0, 0, 0, 0],
    scores: [100, 100, 100, 100],
  };
}

const ids = (earned: Earned[]) => earned.map((e) => e.id);

describe("achievements", () => {
  it("are earned for wins: the first, one off your own draw, a big one, and three", () => {
    const state = game();
    state.history = [won(0, 1)];
    expect(ids(newlyEarned(state, emptyStats(), [], KRIS))).toEqual(["offTheMark"]);
    state.history = [won(0, 1, true), won(0, BIG_FISH_FAAN), ...Array(HAT_TRICK_WINS - 2).fill(won(0, 1))];
    expect(ids(newlyEarned(state, emptyStats(), [], KRIS))).toEqual([
      "offTheMark",
      "selfMade",
      "bigFish",
      "hatTrick",
    ]);
  });

  it("count a second winner on the same discard as a win too", () => {
    const state = game();
    state.history = [{ ...won(0, 2), winner: 1, alsoWon: [{ winner: 0, faan: BIG_FISH_FAAN, value: 32 }] }];
    expect(ids(newlyEarned(state, emptyStats(), [], KRIS))).toEqual(["offTheMark", "bigFish"]);
  });

  it("are earned from the round's counts: sets claimed and quick turns, the player's own only", () => {
    const state = game();
    const stats = emptyStats();
    stats.pungs[0] = PUNG_FU_PUNGS;
    stats.chows[0] = CHOW_HOUND_CHOWS;
    stats.kongs[0] = 1;
    stats.quick[0] = QUICK_DRAW_TURNS;
    stats.pungs[1] = PUNG_FU_PUNGS;
    expect(ids(newlyEarned(state, stats, [], KRIS))).toEqual(["pungFu", "chowHound", "kongGong", "quickDraw"]);
    // One short, nothing.
    stats.pungs[0] -= 1;
    expect(ids(newlyEarned(state, stats, [], KRIS))).not.toContain("pungFu");
  });

  it("are earned for a handful of flowers held at once", () => {
    const state = game();
    state.players[0].flowers = Array.from({ length: FLOWER_GARDEN_FLOWERS }, (_, i) => ({ id: `f${i}#0`, code: `f${i + 1}` }));
    expect(ids(newlyEarned(state, emptyStats(), [], KRIS))).toEqual(["flowerGarden"]);
  });

  it("crown the most chips only once the round is over", () => {
    const state = game();
    state.history = [won(3, 1)];
    state.scores = [10, 0, 0, -10];
    expect(ids(newlyEarned(state, emptyStats(), [], KRIS))).toEqual([]);
    expect(ids(newlyEarned(endGame(state), emptyStats(), [], KRIS))).toEqual(["topOfTheTable"]);
  });

  it("are earned once a run, with the round, the hand and the name they were earned under", () => {
    const state = game();
    state.history = [won(2, 1), won(0, 1)];
    const first = newlyEarned(state, emptyStats(), [], KRIS);
    expect(first).toEqual([{ id: "offTheMark", seat: 0, name: "Kris", round: 2, hand: state.handNumber }]);
    expect(newlyEarned(state, emptyStats(), first, { ...KRIS, round: 3 })).toEqual([]);
  });

  it("each say how they are earned, and have an icon and a title", () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect(a.icon && a.title && a.detail).toBeTruthy();
  });
});
