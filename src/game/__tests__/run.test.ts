import { describe, expect, it } from "vitest";
import { type GameState, type HandRecord, createGame, nextHand } from "../engine";
import type { AchievementId } from "../achievements";
import { emptyStats } from "../gameStats";
import type { Objective } from "../objectives";
import { CHARM_IDS, CHARM_OFFERS, CUTTER_CHIPS, ENVELOPE_CHIPS, HAGGLER_OFF, JEWEL_GEMS } from "../charms";
import { GEMS_PER_ROUND, STARTING_CHIPS } from "../rules";
import {
  ROUNDS_TO_WIN,
  type Run,
  abandonRun,
  beginRounds,
  buyRefusal,
  buyUpgrade,
  charmDue,
  charmRefusal,
  createRound,
  newRun as setUp,
  nextRound,
  openShop,
  pastOf,
  runView,
  settleRound,
  summarize,
  totals,
} from "../run";
import { tableOf } from "../story";
import { type Seat, seatWind } from "../tiles";
import { SHOP_OFFERS, UPGRADES, priceOf } from "../upgrades";

/** A run past its opening, with round 1 being played. */
function newRun(...of: Parameters<typeof setUp>): Run {
  const run = setUp(...of);
  beginRounds(run);
  return run;
}

const EASY: Objective[] = [{ kind: "claims", target: 0 }];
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
  it("goes on while every objective is met, asking more each time, and is won after enough rounds", () => {
    const run = newRun(1, "p", 0);
    let asked = run.objectives;
    expect(asked).toHaveLength(3);
    for (let round = 1; round <= ROUNDS_TO_WIN; round += 1) {
      expect(run.round).toBe(round);
      if (round > 1) {
        // Drawn from what the last round asked, not afresh.
        expect(run.objectives.filter((o) => o.change)).toHaveLength(2);
        expect(run.objectives.map((o) => o.kind)).toEqual(expect.arrayContaining(asked.map((o) => o.kind)));
      }
      asked = run.objectives;
      expect(summarize(run).outcome).toBe("playing");
      clear(run);
      expect(run.status).toBe("cleared");
      run.objectives = asked;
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

  it("writes down what the story turns on", () => {
    const run = newRun(1, null, 0);
    run.objectives = EASY;
    const won = (winner: Seat, from: Seat | null, dealer: Seat): HandRecord => ({
      handNumber: 1, roundWind: "we", dealer, type: "win", winner, from, faan: 2, value: 8, payments: [0, 0, 0, 0], scores: [0, 0, 0, 0],
    });
    const history = [won(0, null, 0), won(0, 2, 1), won(3, 0, 2), won(2, 1, 0)];
    settleRound(run, 0, { ...createRound(run, 0), phase: "gameOver", history }, emptyStats(), 10);
    expect(run.rounds[0]).toMatchObject({ wins: 2, selfDrawn: 1, eastWins: 1, thrown: 1 });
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
    const wire = JSON.stringify(runView(run, 0, createRound(run, 0), emptyStats(), 0));
    expect(wire).not.toContain("987654321");
    expect(wire).not.toContain("profile-secret");
  });
});

describe("Benefit of the Doubt", () => {
  const over = (run: Run) => settleRound(run, 0, { ...createRound(run, 0), phase: "gameOver" }, emptyStats(), 10);

  it("lets one round end an objective short, and is used up on it", () => {
    const run = newRun(1, null, 0);
    run.upgrades = ["dots", "grace"];
    run.objectives = [...EASY, HARD[0]];
    over(run);
    expect(run).toMatchObject({ status: "cleared", upgrades: ["dots"], sold: ["grace"] });
    expect(run.rounds[0]).toMatchObject({ cleared: true, spared: true });
    nextRound(run);
    run.objectives = [...EASY, HARD[0]];
    over(run);
    expect(run.status).toBe("lost");
    // The history says what it was lost for, and what it was played with.
    expect(summarize(run)).toMatchObject({
      outcome: "lost", round: 2, upgrades: ["dots"], charm: run.charm ?? null, missed: [{ kind: HARD[0].kind, target: HARD[0].target }],
    });
  });

  it("is kept when nothing was missed, and no help when two were", () => {
    const run = newRun(1, null, 0);
    run.upgrades = ["grace"];
    clear(run);
    expect(run.upgrades).toEqual(["grace"]);
    expect(run.rounds[0].spared).toBeUndefined();
    nextRound(run);
    run.objectives = [...EASY, HARD[0], { ...HARD[0], kind: HARD[0].kind === "honors" ? "pungs" : "honors", target: 9 }];
    over(run);
    expect(run.status).toBe("lost");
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
      hardestWon: 0, bestFaan: 6,
    });
    expect(totals([])).toMatchObject({ runs: 0, bestRound: 0, bestFaan: 0 });
  });
});

describe("what achievements give a run", () => {
  const past = (...earned: AchievementId[]) => ({ earned, roundsCleared: 0, handsWon: 0 });

  it("is in the purse and the shop from the start, and never on the table", () => {
    const run = newRun(5, "p", 0, past("topOfTheTable", "halfway", "goodCustomer"));
    expect(run.purse).toBe(20);
    expect(createRound(run, 0).scores).toEqual([0, 0, 0, 0]);
    clear(run);
    expect(run.purse).toBe(20 + STARTING_CHIPS);
    expect(run.offers).toHaveLength(4);
    const [first] = run.offers;
    buyUpgrade(run, first);
    expect(run.purse).toBe(120 - Math.round(UPGRADES[first].price * 0.9));
  });

  it("opens the shop before round 1 only when they would buy something there", () => {
    let shut = 0;
    for (let seed = 0; seed < 100; seed += 1) {
      const poor = setUp(seed, null, 0);
      openShop(poor, 5);
      expect(poor).toMatchObject({ status: "opening", offers: [] });
      expect(runView(poor, 0, createRound(poor, 0), emptyStats(), 5).parlor).toBeNull();
      // Forty chips buy the cheapest there is, when it is on sale.
      const run = setUp(seed, "p", 0, past("topOfTheTable", "regular"));
      openShop(run, 5);
      if (run.offers.length > 0) expect(run.offers.some((id) => buyRefusal(run, id) === null)).toBe(true);
      else shut += 1;
    }
    expect(shut).toBeGreaterThan(0);
    expect(shut).toBeLessThan(100);
  });

  it("leaves the shop after round 1 with the stock it would have had", () => {
    const [with_, without] = [0, 1].map(() => setUp(5, "p", 0, past("storysEnd")));
    openShop(with_, 0);
    expect(runView(with_, 0, createRound(with_, 0), emptyStats(), 0).parlor!.talk.length).toBeGreaterThan(0);
    expect(summarize(with_).outcome).toBe("playing");
    beginRounds(with_);
    expect(with_).toMatchObject({ status: "playing", offers: [], purse: 50 });
    clear(with_);
    clear(without);
    expect(with_.offers).toEqual(without.offers);
  });

  it("is nothing for a run whose record could not be read, which says so, or one begun before there was any", () => {
    const view = (run: Run) => runView(run, 0, createRound(run, 0), emptyStats(), 0);
    expect(view(newRun(5, "p", 0, null))).toMatchObject({ purse: 0, past: null, pastUnread: true });
    const old = newRun(5, "p", 0);
    delete old.perks;
    delete old.past;
    expect(view(old)).toMatchObject({ perks: { chips: 0 }, past: null, pastUnread: false });
    clear(old);
    expect(old.offers).toHaveLength(3);
  });

  it("counts what older runs show they did, though nothing was kept of it then", () => {
    const base = summarize(newRun(1, null, 0));
    const { achievements: _, found: __, ...before } = { ...base, handsWon: 12, bestFaan: 8, roundsCleared: 4 };
    expect(pastOf([])).toEqual({ ...past(), found: { met: [], bought: [] }, tier: 0 });
    expect(pastOf([before])).toEqual({ earned: ["offTheMark", "bigFish", "whale", "halfway"], roundsCleared: 4, handsWon: 12, found: { met: [], bought: [] }, tier: 0 });
    expect(pastOf([before, { ...base, achievements: ["kongGong"] }, { ...before, id: "c" }, { ...before, id: "d" }]).earned).toEqual([
      "offTheMark", "bigFish", "kongGong", "whale", "halfway", "regular",
    ]);
  });
});

describe("what a player has come across", () => {
  const view = (run: Run) => runView(run, 0, createRound(run, 0), emptyStats(), 0);
  const signs = (run: Run, round: number) => tableOf({ ...run, round }).map((r) => r.sign);

  it("is everybody who has sat down so far, and nobody still to come", () => {
    const run = newRun(5, "p", 0);
    expect(new Set(view(run).found.met)).toEqual(new Set(signs(run, 1)));
    clear(run);
    expect(view(run).found.met).toHaveLength(3);
    nextRound(run);
    expect(new Set(view(run).found.met)).toEqual(new Set([...signs(run, 1), ...signs(run, 2)]));
    expect(summarize(run).found).toEqual(view(run).found);
  });

  it("is nobody while the opening shop is open, even if the run ends there, but what it sold counts", () => {
    const run = setUp(5, "p", 0, { earned: ["storysEnd"], roundsCleared: 0, handsWon: 0 });
    openShop(run, 0);
    const id = run.offers.find((o) => buyRefusal(run, o) === null)!;
    buyUpgrade(run, id);
    expect(view(run).found).toEqual({ met: [], bought: [id] });
    abandonRun(run, 0, createRound(run, 0), emptyStats(), 0);
    expect(summarize(run).found).toEqual({ met: [], bought: [id] });
  });

  it("adds up over runs, each once, and carries into the next", () => {
    const base = summarize(newRun(1, null, 0));
    const past = pastOf([
      { ...base, found: { met: ["pig", "ox"], bought: ["pearl"] } },
      { ...base, id: "b", found: { met: ["ox"], bought: ["moon", "pearl"] } },
    ]);
    expect(past.found!.met).toEqual(["ox", "pig"]);
    expect([...past.found!.bought].sort()).toEqual(["moon", "pearl"]);
    const run = newRun(5, "p", 0, past);
    expect(new Set(view(run).found.met)).toEqual(new Set(["ox", "pig", ...signs(run, 1)]));
    // A run begun before any of this was kept still says what it has seen itself.
    expect(view(newRun(5, "p", 0, { earned: [], roundsCleared: 0, handsWon: 0 })).found.met).toHaveLength(3);
  });
});

describe("gems and the perk", () => {
  it("puts out three different perks, the same for the same seed, and every one of them somewhere", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed += 1) {
      const { charms } = setUp(seed, null, 0);
      expect(new Set(charms).size).toBe(CHARM_OFFERS);
      expect(setUp(seed, null, 9).charms).toEqual(charms);
      charms!.forEach((id) => seen.add(id));
    }
    expect([...seen].sort()).toEqual([...CHARM_IDS].sort());
  });

  it("takes only one of the three, and only before round 1", () => {
    const run = setUp(1, null, 0);
    expect(charmDue(run)).toBe(true);
    const other = CHARM_IDS.find((id) => !run.charms!.includes(id))!;
    expect(charmRefusal(run, run.charms![0])).toBeNull();
    expect(charmRefusal(run, other)).toMatch(/not one of the three/);
    run.charm = run.charms![0];
    expect(charmDue(run)).toBe(false);
    beginRounds(run);
    expect(charmRefusal(run, run.charms![1])).toMatch(/before round 1/);
    // A run begun before there were any goes on without.
    expect(charmDue({ status: "opening" })).toBe(false);
  });

  it("gives two gems with every round and keeps what is left, and a third with the Jewel Box", () => {
    for (const [charm, each] of [["reach", GEMS_PER_ROUND], ["jewel", GEMS_PER_ROUND + JEWEL_GEMS]] as const) {
      const run = setUp(1, null, 0);
      run.charm = charm;
      beginRounds(run);
      expect(run.gems).toBe(each);
      run.gems! -= 1;
      clear(run);
      nextRound(run);
      expect(run.gems).toBe(2 * each - 1);
    }
  });

  it("adds the Red Envelope to the purse for a round cleared", () => {
    const run = setUp(1, null, 0);
    run.charm = "envelope";
    beginRounds(run);
    clear(run);
    expect(run.purse).toBe(STARTING_CHIPS + ENVELOPE_CHIPS);
  });

  it("pays for every gem in hand with the Gem Cutter, and leaves the gems", () => {
    const run = setUp(1, null, 0);
    run.charm = "cutter";
    beginRounds(run);
    clear(run);
    expect(run.purse).toBe(STARTING_CHIPS + GEMS_PER_ROUND * CUTTER_CHIPS);
    expect(run.gems).toBe(GEMS_PER_ROUND);
  });

  it("puts out one more upgrade with the Keen Eye, and takes a quarter off with the Haggler", () => {
    const shop = (charm: "reach" | "eye" | "haggler") => {
      const run = setUp(1, null, 0);
      run.charm = charm;
      beginRounds(run);
      clear(run);
      run.purse = 1000;
      const id = run.offers![0];
      const { terms } = runView(run, 0, createRound(run, 0), emptyStats(), 0);
      expect(buyRefusal(run, id)).toBeNull();
      const offers = run.offers!.length;
      buyUpgrade(run, id);
      return { offers, paid: 1000 - run.purse, id, terms };
    };
    const plain = shop("reach");
    expect(plain).toMatchObject({ offers: SHOP_OFFERS, paid: UPGRADES[plain.id].price });
    expect(shop("eye").offers).toBe(SHOP_OFFERS + 1);
    const haggled = shop("haggler");
    expect(haggled.paid).toBe(priceOf(haggled.id, HAGGLER_OFF));
    expect(haggled.paid).toBeLessThan(UPGRADES[haggled.id].price);
    // What the shop shows is what it charges.
    expect(haggled.terms.discount).toBe(HAGGLER_OFF);
  });

  it("does nothing for the shop before round 1, where the perk could be changed after buying", () => {
    const run = setUp(1, null, 0);
    run.purse = 1000;
    run.offers = ["redDragon"];
    run.charm = "haggler";
    buyUpgrade(run, "redDragon");
    expect(run.purse).toBe(1000 - UPGRADES.redDragon.price);
  });
});
