import { describe, expect, it } from "vitest";
import { type GameState, createGame, nextHand } from "../engine";
import { emptyStats } from "../gameStats";
import type { Objective } from "../objectives";
import { STARTING_CHIPS } from "../rules";
import {
  ROUNDS_TO_WIN,
  type Run,
  abandonRun,
  buyRefusal,
  buyUpgrade,
  createRound,
  newRun,
  nextRound,
  runView,
  settleRound,
  summarize,
  totals,
} from "../run";
import { type Seat, seatWind } from "../tiles";
import { UPGRADES } from "../upgrades";

const EASY: Objective[] = [{ kind: "place", target: 4 }];
const HARD: Objective[] = [{ kind: "winHands", target: 1 }];

/** The hand settled: won by `winner` off the next seat, or drawn. */
function settled(state: GameState, winner: Seat | null): GameState {
  return {
    ...state,
    phase: "handOver",
    result:
      winner === null
        ? { type: "washout", winner: null, from: null, score: null, payments: [0, 0, 0, 0], dealerKeeps: false }
        : {
            type: "win",
            winner,
            from: ((winner + 1) % 4) as Seat,
            score: null,
            payments: [0, 0, 0, 0],
            dealerKeeps: winner === state.dealer,
          },
  };
}

function clear(run: Run, now = 10): void {
  run.objectives = EASY;
  settleRound(run, 0, { ...createRound(run, 0), phase: "gameOver" }, emptyStats(), now);
}

describe("a round", () => {
  it("opens with the player as East and ends when the deal comes back to them", () => {
    let state = createRound(newRun(3, null, 0), 0);
    expect(state.dealer).toBe(0);
    expect(seatWind(0, state.dealer)).toBe("we");
    const winds: string[] = [];
    // Nobody keeps the deal: four hands, the player sitting at each wind once.
    for (let i = 0; i < 4; i += 1) {
      expect(state.phase).not.toBe("gameOver");
      winds.push(seatWind(0, state.dealer));
      state = nextHand(settled(state, ((state.dealer + 1) % 4) as Seat));
    }
    expect(winds).toEqual(["we", "wn", "ww", "ws"]);
    expect(state.phase).toBe("gameOver");
  });

  it("is longer when East wins, since East keeps the deal", () => {
    let state = createRound(newRun(3, null, 0), 0);
    state = nextHand(settled(state, 0));
    expect(state.dealer).toBe(0);
    expect(state.phase).not.toBe("gameOver");
  });

  it("deals the same hand again for the same run, and another for the next round", () => {
    const run = newRun(9, null, 0);
    const codes = (s: GameState) => s.players[0].hand.map((t) => t.code).join();
    const first = codes(createRound(run, 0));
    expect(codes(createRound(run, 0))).toBe(first);
    clear(run);
    nextRound(run);
    const second = createRound(run, 0);
    expect(codes(second)).not.toBe(first);
    // The round wind follows the round, and chips start level.
    expect(second.roundWind).toBe("ws");
    expect(second.scores).toEqual([0, 0, 0, 0]);
  });
});

describe("a later round", () => {
  it("runs one wind too, whichever wind it is", () => {
    const run = newRun(9, null, 0);
    clear(run);
    nextRound(run);
    let state = createRound(run, 0);
    for (let i = 0; i < 4; i += 1) {
      expect(state.phase).not.toBe("gameOver");
      state = nextHand(settled(state, ((state.dealer + 1) % 4) as Seat));
    }
    expect(state).toMatchObject({ phase: "gameOver", roundWind: "ws" });
  });
});

describe("a run", () => {
  it("goes on while every objective is met, asking one more each time, and is won after enough rounds", () => {
    const run = newRun(1, "p", 0);
    for (let round = 1; round <= ROUNDS_TO_WIN; round += 1) {
      expect(run.round).toBe(round);
      expect(run.objectives).toHaveLength(round);
      expect(summarize(run).outcome).toBe("playing");
      clear(run);
      expect(run.status).toBe("cleared");
      if (round < ROUNDS_TO_WIN) nextRound(run);
    }
    expect(summarize(run).outcome).toBe("won");
    // Carried on and lost, a won run stays won.
    nextRound(run);
    run.objectives = HARD;
    settleRound(run, 0, createGame({ seed: 1 }), emptyStats(), 99);
    expect(run).toMatchObject({ status: "lost", endedAt: 99 });
    expect(summarize(run)).toMatchObject({ outcome: "won", roundsCleared: ROUNDS_TO_WIN });
  });

  it("ends the moment one objective is missed, however many were met", () => {
    const run = newRun(1, null, 0);
    run.objectives = [...EASY, ...HARD];
    settleRound(run, 0, createGame({ seed: 1 }), emptyStats(), 50);
    expect(run.status).toBe("lost");
    expect(run.rounds[0]).toMatchObject({ cleared: false, chips: STARTING_CHIPS });
    expect(run.rounds[0].objectives.map((o) => o.status)).toEqual(["met", "failed"]);
    expect(summarize(run)).toMatchObject({ outcome: "lost", objectivesMet: 1, roundsCleared: 0 });
  });

  it("keeps the rounds already cleared when it is given up", () => {
    const run = newRun(1, null, 0);
    clear(run);
    abandonRun(run, 0, createGame({ seed: 1 }), emptyStats(), 70);
    // Between rounds nothing was in hand to write down.
    expect(run.rounds).toHaveLength(1);
    expect(summarize(run)).toMatchObject({ outcome: "abandoned", roundsCleared: 1, endedAt: 70 });
  });

  it("keeps the seed and the profile from its screens", () => {
    const run = newRun(987654321, "profile-secret", 0);
    const wire = JSON.stringify(runView(run, 0, createRound(run, 0), emptyStats()));
    expect(wire).not.toContain("987654321");
    expect(wire).not.toContain("profile-secret");
  });
});

describe("the shop", () => {
  it("opens once a round is cleared, on the chips it was finished with, and shuts when the next is dealt", () => {
    const run = newRun(5, null, 0);
    expect(buyRefusal(run, "dots")).toMatch(/only open between rounds/);
    run.objectives = EASY;
    settleRound(run, 0, { ...createRound(run, 0), phase: "gameOver", scores: [25, -5, -10, -10] }, emptyStats(), 1);
    expect(run.purse).toBe(STARTING_CHIPS + 25);
    expect(run.offers).toHaveLength(3);

    const [first, second] = run.offers;
    buyUpgrade(run, first);
    expect(run.purse).toBe(STARTING_CHIPS + 25 - UPGRADES[first].price);
    expect(buyRefusal(run, first)).toMatch(/already have/);
    run.purse = UPGRADES[second].price - 1;
    expect(buyRefusal(run, second)).toMatch(/not have enough/);
    run.purse += 1;
    expect(buyRefusal(run, second)).toBeNull();
    const absent = (Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]).find((id) => !run.offers.includes(id))!;
    expect(buyRefusal(run, absent)).toMatch(/does not have/);

    nextRound(run);
    expect(run.offers).toEqual([]);
    const state = createRound(run, 0);
    // Bought things come to the table; what was spent, or kept, does not.
    expect(state.upgrades).toEqual([first]);
    expect(state.scores).toEqual([0, 0, 0, 0]);
    // What is not spent is still there after the next round.
    const kept = run.purse;
    clear(run);
    expect(run.purse).toBe(kept + STARTING_CHIPS);
    expect(run.offers).not.toContain(first);
  });

  it("takes nothing from a round finished in debt, and does not open after a miss", () => {
    const run = newRun(5, null, 0);
    run.objectives = EASY;
    settleRound(run, 0, { ...createRound(run, 0), phase: "gameOver", scores: [-130, 130, 0, 0] }, emptyStats(), 1);
    expect(run.purse).toBe(0);
    const lost = newRun(5, null, 0);
    lost.objectives = HARD;
    settleRound(lost, 0, createGame({ seed: 1 }), emptyStats(), 1);
    expect(lost).toMatchObject({ status: "lost", purse: 0, offers: [] });
  });
});

describe("progress over many runs", () => {
  it("adds up what was done and keeps the best", () => {
    const base = summarize(newRun(1, null, 0));
    const all = totals([
      { ...base, outcome: "won", roundsCleared: 4, objectivesMet: 10, handsPlayed: 20, handsWon: 7, bestFaan: 6 },
      { ...base, outcome: "lost", roundsCleared: 1, objectivesMet: 2, handsPlayed: 9, handsWon: 1, bestFaan: 3 },
    ]);
    expect(all).toEqual({
      runs: 2,
      runsWon: 1,
      bestRound: 4,
      roundsCleared: 5,
      objectivesMet: 12,
      handsPlayed: 29,
      handsWon: 8,
      bestFaan: 6,
    });
    expect(totals([])).toMatchObject({ runs: 0, bestRound: 0, bestFaan: 0 });
  });
});
