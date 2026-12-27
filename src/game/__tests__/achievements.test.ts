import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  BIG_FISH_FAAN,
  CHOW_HOUND_CHOWS,
  type Earned,
  NO_PAST,
  OLD_HAND_WINS,
  REGULAR_ROUNDS,
  type RunSoFar,
  WHALE_FAAN,
  FLOWER_GARDEN_FLOWERS,
  HAT_TRICK_WINS,
  PUNG_FU_PUNGS,
  newlyEarned,
  perksOf,
} from "../achievements";
import { type GameState, type HandRecord, createGame, endGame } from "../engine";
import { emptyStats } from "../gameStats";
import { perkText } from "../perks";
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

  it("are earned from the round's counts: the sets claimed, the player's own only", () => {
    const state = game();
    const stats = emptyStats();
    stats.pungs[0] = PUNG_FU_PUNGS;
    stats.chows[0] = CHOW_HOUND_CHOWS;
    stats.kongs[0] = 1;
    stats.pungs[1] = PUNG_FU_PUNGS;
    expect(ids(newlyEarned(state, stats, [], KRIS))).toEqual(["pungFu", "chowHound", "kongGong"]);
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
    for (const a of ACHIEVEMENTS) expect(a.icon && a.title && a.detail && perkText(a.unlocks)).toBeTruthy();
  });

  const run = (change: Partial<RunSoFar> = {}): RunSoFar => ({ round: 1, won: false, rounds: [], upgrades: [], past: NO_PAST, ...change });
  const cleared = (n: number, wins = 0) => Array.from({ length: n }, (_, i) => ({ round: i + 1, cleared: true, wins }));
  const earns = (change: Partial<RunSoFar>, state = game()) => ids(newlyEarned(state, emptyStats(), [], KRIS, run(change)));

  it("are earned for how far a run has got and what it has bought", () => {
    expect(earns({ rounds: cleared(2) })).toEqual([]);
    expect(earns({ rounds: cleared(3) })).toEqual(["halfway"]);
    expect(earns({ won: true })).toEqual(["storysEnd"]);
    expect(earns({ upgrades: ["redDragon", "kong", "dots"] })).toEqual([]);
    expect(earns({ upgrades: ["redDragon", "kong", "dots", "east"] })).toEqual(["goodCustomer"]);
    expect(earns({ upgrades: ["pearl"] })).toEqual(["rareFind"]);
    const state = game();
    state.history = [won(0, WHALE_FAAN)];
    expect(earns({}, state)).toContain("whale");
  });

  it("add this run to every one before it, the hand just won included and no round twice", () => {
    expect(earns({ past: { ...NO_PAST, roundsCleared: REGULAR_ROUNDS - 2 }, rounds: cleared(1) })).toEqual([]);
    expect(earns({ past: { ...NO_PAST, roundsCleared: REGULAR_ROUNDS - 2 }, rounds: cleared(2) })).toEqual(["regular"]);
    const state = game();
    state.history = [won(0, 1)];
    const past = { ...NO_PAST, handsWon: OLD_HAND_WINS - 3 };
    expect(earns({ past, round: 2, rounds: cleared(1, 2) }, state)).toContain("oldHand");
    // Round 1 is settled, so its win is in the record and must not be counted from the table as well.
    expect(earns({ past, round: 1, rounds: cleared(1, 1) }, state)).not.toContain("oldHand");
    // Met in an earlier run, it is not met again by the first hand of this one.
    expect(earns({ past: { ...past, handsWon: 90, earned: ["oldHand"] } }, state)).not.toContain("oldHand");
    // Not known, not guessed.
    expect(earns({ past: null }, state)).not.toContain("oldHand");
  });

  it("say when it is the first time ever, and nothing when that is not known", () => {
    const state = game();
    state.history = [won(0, 1)];
    const first = (past: RunSoFar["past"]) => newlyEarned(state, emptyStats(), [], KRIS, run({ past }))[0].first;
    expect(first(NO_PAST)).toBe(true);
    expect(first({ ...NO_PAST, earned: ["offTheMark"] })).toBeUndefined();
    expect(first(null)).toBeUndefined();
    expect(first(undefined)).toBeUndefined();
  });

  it("add up to what a run starts with", () => {
    expect(perksOf([])).toEqual({ chips: 0, luck: 0, offers: 0, discount: 0 });
    expect(perksOf(["offTheMark", "topOfTheTable", "bigFish"])).toEqual({ chips: 30, luck: 1, offers: 0, discount: 0 });
    expect(perksOf(ACHIEVEMENTS.map((a) => a.id))).toEqual({ chips: 170, luck: 4, offers: 1, discount: 10 });
  });
});
