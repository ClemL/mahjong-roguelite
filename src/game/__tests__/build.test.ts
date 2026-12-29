import { describe, expect, it } from "vitest";
import { begin, dealt, lobby, phoneView, tableView } from "@/components/__tests__/fixtures";
import { BOSS_RULES, ECLIPSE_TILES, IRON_GEMS, bossRuleOf } from "../bosses";
import { type GameState, advanceTurn, atRisk, createGame, declareSelfDraw, discard } from "../engine";
import { type Objective, OPENING_OBJECTIVES, STEPS, drawObjectives } from "../objectives";
import { NO_PERKS } from "../perks";
import { type Room, advance, buy, chooseTier, drain, play, rerollShop, sell, startRun } from "../room";
import { DEFAULT_RULES, GEMS_PER_ROUND, MINI_WALL, minFaanFor } from "../rules";
import {
  type Run,
  type RunSummary,
  beginRounds,
  createRound,
  dailyBest,
  newRun,
  pastOf,
  runView,
  settleRound,
  shopTerms,
  summarize,
  totals,
} from "../run";
import { emptyStats } from "../gameStats";
import { type WinContext, scoreHand } from "../scoring";
import { STORY_IDS, STORY_ROUNDS, storyOf, tableOf } from "../story";
import { SYNERGIES, SYNERGY_IDS, SYNERGY_NEEDS, synergiesOf, synergyStep, synergyWith } from "../synergies";
import { HARD_BOTS_FROM, HARD_BOT_FAAN, HARD_MARKUP, HARD_OPENING, HARD_RAISES, LAST_TIER, TIERS } from "../tiers";
import type { Tile } from "../tiles";
import { REROLL_CHIPS, UPGRADE_IDS, type UpgradeId, drawOffers, priceOf, salePrice } from "../upgrades";

const tiles = (codes: string): Tile[] => codes.split(" ").map((code, i) => ({ id: `${code}-${i}`, code }));
const EASY: Objective[] = [{ kind: "claims", target: 0 }];

function win(codes: string, upgrades: UpgradeId[], extra: Partial<WinContext> = {}) {
  const concealed = tiles(codes);
  return scoreHand({
    concealed,
    melds: [],
    flowers: tiles("f1"),
    winningTile: concealed.at(-1)!.code,
    seat: 1,
    dealer: 0,
    roundWind: "we",
    selfDrawn: false,
    robbingKong: false,
    onKongReplacement: false,
    onLastTile: false,
    config: DEFAULT_RULES,
    upgrades,
    ...extra,
  })!;
}

/** A run in the shop after `round`, with chips to spend. */
function atShop(purse = 500, round = 1): Run {
  const run = newRun(42, null, 0);
  beginRounds(run);
  run.round = round;
  run.objectives = EASY;
  settleRound(run, 0, createGame({ seed: 1 }), emptyStats(), 1);
  run.purse = purse;
  return run;
}

describe("synergies", () => {
  it("come from upgrades that belong to one set each, with enough of them to choose from", () => {
    const all = SYNERGY_IDS.flatMap((id) => SYNERGIES[id].of);
    expect(new Set(all).size).toBe(all.length);
    for (const id of SYNERGY_IDS) expect(SYNERGIES[id].of.length).toBeGreaterThanOrEqual(SYNERGY_NEEDS);
    expect(synergyWith("redDragon")).toBe("court");
    expect(synergyWith("pearl")).toBeNull();
  });

  it("need two of a set, and say which purchase would complete one", () => {
    expect(synergiesOf(["redDragon", "dots"])).toEqual([]);
    expect(synergiesOf(["redDragon", "dots", "dragons"])).toEqual(["court"]);
    expect(synergyStep("greenDragon", [])).toEqual({ id: "court", completes: false });
    expect(synergyStep("greenDragon", ["redDragon"])).toEqual({ id: "court", completes: true });
    // On already, or in no set at all: nothing to say.
    expect(synergyStep("greenDragon", ["redDragon", "dragons"])).toBeNull();
    expect(synergyStep("pearl", ["redDragon"])).toBeNull();
  });

  it("add a faan of their own, after the upgrades and only when the hand meets them", () => {
    const hand = "m1 m2 m3 p4 p5 p6 p7 p7 p7 dr dr dr s5 s5";
    const scored = win(hand, ["redDragon", "greenDragon"]);
    expect(scored.patterns.slice(-2).map((p) => [p.key, p.faan])).toEqual([["upgrade:redDragon", 3], ["synergy:court", 2]]);
    expect(win("m1 m2 m3 p4 p5 p6 p7 p7 p7 s2 s3 s4 s5 s5", ["redDragon", "greenDragon"]).patterns.some((p) => p.key.startsWith("synergy"))).toBe(false);
  });

  it("each pay for what they say", () => {
    const base = { sets: [], pair: null, concealed: false, claimed: 0, knockedOut: 0, selfDrawn: false, flowers: 0, east: false };
    const chow = { type: "chow" as const, codes: ["m1", "m2", "m3"] };
    const pung = { type: "pung" as const, codes: ["p4", "p4", "p4"] };
    expect(SYNERGIES.kingdoms.faan({ ...base, sets: [chow, pung] })).toBe(1);
    expect(SYNERGIES.kingdoms.faan({ ...base, sets: [chow, chow] })).toBe(0);
    expect(SYNERGIES.river.faan({ ...base, sets: [chow, chow, chow, pung] })).toBe(1);
    expect(SYNERGIES.river.faan({ ...base, sets: [chow, chow, pung, pung] })).toBe(0);
    expect(SYNERGIES.quarry.faan({ ...base, sets: [chow, chow, pung, pung] })).toBe(1);
    expect(SYNERGIES.quarry.faan({ ...base, sets: [chow, chow, chow, pung] })).toBe(0);
    expect(SYNERGIES.court.faan({ ...base, sets: [chow, chow, chow, pung], pair: "dw" })).toBe(2);
    expect(SYNERGIES.court.faan({ ...base, sets: [chow, chow, chow, pung], pair: "m1" })).toBe(0);
    expect(SYNERGIES.garden.faan({ ...base, flowers: 1 })).toBe(1);
    expect(SYNERGIES.dawn.faan(base)).toBe(1);
    expect(SYNERGIES.dawn.faan({ ...base, east: true })).toBe(0);
    expect(SYNERGIES.tide.faan({ ...base, selfDrawn: true })).toBe(1);
    expect(SYNERGIES.market.faan({ ...base, claimed: 1 })).toBe(1);
    expect(SYNERGIES.market.faan({ ...base, claimed: 1, selfDrawn: true })).toBe(0);
    for (const id of ["garden", "tide", "market"] as const) expect(SYNERGIES[id].faan(base)).toBe(0);
  });
});

describe("the shop’s other business", () => {
  it("puts out others for a price that climbs, and starts again at the next shop", () => {
    const room = shopRoom(100);
    const first = room.run!.offers;
    rerollShop(room);
    expect(room.run!.purse).toBe(100 - REROLL_CHIPS);
    expect(room.run!.offers).toHaveLength(first.length);
    expect(room.run!.offers.some((id) => first.includes(id))).toBe(false);
    expect(tableView(room).run!.rerollCost).toBe(2 * REROLL_CHIPS);
    advance(room, 5);
    expect(tableView(room).run!.rerollCost).toBeNull();
    expect(() => rerollShop(room)).toThrow("between rounds");
  });

  it("will not do it for a player who cannot pay", () => {
    const room = shopRoom(REROLL_CHIPS - 1);
    expect(() => rerollShop(room)).toThrow("enough chips");
  });

  it("draws the same again for the same count, and falls back on what was shown when little is left", () => {
    expect(drawOffers(7, 2, [], NO_PERKS, 1)).toEqual(drawOffers(7, 2, [], NO_PERKS, 1));
    const owned = UPGRADE_IDS.slice(3);
    expect([...drawOffers(7, 2, owned, NO_PERKS, 1, UPGRADE_IDS.slice(0, 3))].sort()).toEqual([...UPGRADE_IDS.slice(0, 3)].sort());
  });

  it("buys an upgrade back for half, never for more than it cost", () => {
    const room = shopRoom(500);
    const [id] = room.run!.offers;
    buy(room, id);
    sell(room, id);
    expect(room.run!.upgrades).toEqual([]);
    expect(room.run!.purse).toBe(500 - priceOf(id) + salePrice(id));
    expect(() => sell(room, id)).toThrow("do not have that");
    // Still something they have come across.
    expect(summarize(room.run!).found!.bought).toEqual([id]);
    for (const u of UPGRADE_IDS) for (const off of [-HARD_MARKUP, 0, 10, 35]) expect(salePrice(u, off)).toBeLessThan(priceOf(u, 35));
  });

  it("is shut to both while a round is played", () => {
    const room = dealt();
    room.run!.upgrades = ["dots"];
    expect(() => sell(room, "dots")).toThrow("between rounds");
  });
});

function shopRoom(purse: number): Room {
  const room = dealt();
  room.run = { ...atShop(purse), charm: null };
  room.state = { ...room.state, phase: "gameOver" };
  return room;
}

describe("tiers", () => {
  const won = (tier?: number): RunSummary => ({
    id: `r${tier}`, startedAt: 1, endedAt: 2, outcome: "won", roundsCleared: 8, objectivesMet: 20, handsPlayed: 30, handsWon: 12, bestFaan: 6,
    ...(tier === undefined ? {} : { tier }),
  });

  it("open one at a time, by winning a run at the one before, runs from before there were any included", () => {
    expect(pastOf([]).tier).toBe(0);
    expect(pastOf([{ ...won(), outcome: "lost" }]).tier).toBe(0);
    expect(pastOf([won()]).tier).toBe(1);
    expect(pastOf([won(), won(1)]).tier).toBe(2);
    expect(pastOf([won(LAST_TIER)]).tier).toBe(LAST_TIER);
    expect(totals([won(), won(2)]).hardestWon).toBe(2);
    expect(totals([]).hardestWon).toBeNull();
  });

  it("are chosen before round 1, no further than the player has got", () => {
    const room = lobby();
    startRun(room, 42, 0, { earned: [], roundsCleared: 0, handsWon: 0, tier: 1 });
    expect(tableView(room).run).toMatchObject({ tier: 0, tierOpen: 1 });
    for (const wrong of [2, -1, 0.5, "1", 99]) expect(() => chooseTier(room, wrong)).toThrow();
    chooseTier(room, 1);
    begin(room, 0);
    expect(phoneView(room).run).toMatchObject({ tier: 1, tierOpen: null, gems: GEMS_PER_ROUND - 1 });
    expect(() => chooseTier(room, 0)).toThrow("before round 1");
    expect(summarize(room.run!).tier).toBe(1);
  });

  it("each keep what the last asked and add their own", () => {
    const at = (tier: number) => {
      const run = { ...atShop(), tier, round: HARD_BOTS_FROM };
      return { discount: shopTerms(run).discount, bots: minFaanFor(createRound(run, 0).config, false) };
    };
    expect(TIERS.map((_, tier) => at(tier))).toEqual([
      { discount: 0, bots: 2 },
      { discount: 0, bots: 2 },
      { discount: -HARD_MARKUP, bots: 2 },
      { discount: -HARD_MARKUP, bots: HARD_BOT_FAAN },
    ]);
    expect(minFaanFor(createRound({ ...atShop(), tier: LAST_TIER, round: HARD_BOTS_FROM - 1 }, 0).config, false)).toBe(2);
    // Nothing on the shop before round 1, where the tier can still be changed after buying.
    expect(shopTerms({ status: "opening", tier: 3 }).discount).toBe(0);
  });

  it("ask more of a round from the second on, and what an easier one asks is kept", () => {
    for (let seed = 0; seed < 60; seed += 1) {
      const easy = drawObjectives(seed, 1);
      const hard = drawObjectives(seed, 1, [], 1);
      expect(easy).toHaveLength(OPENING_OBJECTIVES);
      expect(hard).toHaveLength(OPENING_OBJECTIVES + HARD_OPENING);
      expect(hard).toEqual(expect.arrayContaining(easy));
      expect(new Set(hard.map((o) => o.kind)).size).toBe(hard.length);
    }
  });

  it("raise one more in every odd round from the third", () => {
    const last: Objective[] = (["winHands", "bigHand", "claims", "chows", "pungs", "safeHands"] as const).map((kind) => ({ kind, target: STEPS[kind][0][0] }));
    const changed = (tier: number, round: number) => drawObjectives(5, round, last, tier).filter((o) => o.change).length;
    expect([0, 1, 2, 3].map((tier) => changed(tier, 7))).toEqual([2, 2, 2 + HARD_RAISES, 2 + HARD_RAISES]);
    expect([0, 1, 2, 3].map((tier) => changed(tier, 8))).toEqual([2, 2, 2, 2]);
  });

  it("change round 1 as they are chosen, and back again", () => {
    const room = lobby();
    startRun(room, 42, 0, { earned: [], roundsCleared: 0, handsWon: 0, tier: 1 });
    const before = room.run!.objectives;
    chooseTier(room, 1);
    expect(tableView(room).run!.objectives).toHaveLength(OPENING_OBJECTIVES + HARD_OPENING);
    chooseTier(room, 0);
    expect(room.run!.objectives).toEqual(before);
  });
});

describe("the daily run", () => {
  const past = { earned: ["storysEnd" as const], roundsCleared: 9, handsWon: 9, tier: 2 };

  it("is the same whoever plays it: the deal, the perks on offer, no unlocks and no tier", () => {
    const [mine, yours] = [lobby(1), lobby(2)];
    startRun(mine, 99, 10, past, "2026-12-28");
    startRun(yours, 99, 20, null, "2026-12-28");
    expect(mine.run!.charms).toEqual(yours.run!.charms);
    expect(mine.run!.perks).toEqual(NO_PERKS);
    expect([mine.rngSeed, mine.rngCalls]).toEqual([yours.rngSeed, yours.rngCalls]);
    expect(() => chooseTier(mine, 1)).toThrow("same for everybody");
    for (const room of [mine, yours]) begin(room, 30);
    expect(mine.state.players.map((p) => p.hand)).toEqual(yours.state.players.map((p) => p.hand));
    const view = tableView(mine).run!;
    expect(view).toMatchObject({ daily: "2026-12-28", tierOpen: null });
    expect(JSON.stringify(view)).not.toContain("seed");
  });

  it("keeps the best of the day’s tries", () => {
    const run = (daily: string | undefined, roundsCleared: number, objectivesMet: number): RunSummary => ({
      id: `${daily}${roundsCleared}${objectivesMet}`, startedAt: 1, endedAt: 2, outcome: "lost", roundsCleared, objectivesMet, handsPlayed: 1, handsWon: 0, bestFaan: 0,
      ...(daily ? { daily } : {}),
    });
    const runs = [run("a", 2, 7), run("a", 2, 9), run("b", 5, 20), run(undefined, 8, 40)];
    expect(dailyBest(runs, "a")).toEqual({ day: "a", tries: 2, roundsCleared: 2, objectivesMet: 9, won: false });
    expect(dailyBest(runs, "c")).toBeNull();
  });
});

describe("bosses", () => {
  /** A run on round `round` of this story. */
  const runIn = (story: (typeof STORY_IDS)[number], round = STORY_ROUNDS): Run => {
    const seed = Array.from({ length: 99 }, (_, i) => i).find((s) => storyOf(s) === story)!;
    const run = newRun(seed, null, 0);
    beginRounds(run);
    run.round = round;
    return run;
  };

  it("bend one rule each, in the last round of a story and no other", () => {
    expect(new Set(STORY_IDS.map(bossRuleOf)).size).toBe(STORY_IDS.length);
    for (const story of STORY_IDS) {
      expect(createRound(runIn(story), 0).config.boss).toEqual({ seat: 3, rule: bossRuleOf(story) });
      expect(tableOf(runIn(story))[2].form).toBe("demon");
      for (const round of [1, STORY_ROUNDS - 1, STORY_ROUNDS + 1]) expect(createRound(runIn(story, round), 0).config.boss).toBeUndefined();
    }
    for (const rule of Object.values(BOSS_RULES)) expect(rule.detail.length).toBeLessThan(80);
  });

  it("are announced in the shop before their round, by the rule and not by name", () => {
    const run = { ...runIn("stage", STORY_ROUNDS - 1), status: "cleared" as const };
    const state = createGame({ seed: 1 });
    expect(runView(run, 0, state, emptyStats(), 0).boss).toBe("encore");
    expect(runView({ ...run, status: "playing" }, 0, state, emptyStats(), 0).boss).toBeNull();
    expect(runView({ ...run, round: 3 }, 0, state, emptyStats(), 0).boss).toBeNull();
  });

  it("shorten the wall under a new moon", () => {
    expect(createRound(runIn("moon"), 0).config.miniWall).toBe(MINI_WALL - ECLIPSE_TILES);
    expect(createRound(runIn("smith"), 0).config.miniWall).toBe(MINI_WALL);
  });

  /** Seat 3 about to draw its own win, worth the same to anybody. */
  const drawing = (boss?: GameState["config"]["boss"]): Room => {
    const room = dealt();
    const { state } = room;
    const hand = tiles("m1 m1 m1 m2 m2 m2 m3 m3 m3 m4 m4 m4 we we").map((t, i) => ({ ...t, id: `x${i}` }));
    room.state = {
      ...state,
      config: { ...state.config, ...(boss ? { boss } : {}) },
      turn: 3,
      phase: "action",
      lastDiscard: null,
      drawnTileId: "x13",
      players: state.players.map((p) => (p.seat === 3 ? { ...p, hand, melds: [], flowers: [] } : p)),
    };
    return room;
  };

  it("are paid half as much again for an encore, and nobody else is", () => {
    const plain = declareSelfDraw(drawing().state, 3);
    const encore = declareSelfDraw(drawing({ seat: 3, rule: "encore" }).state, 3);
    const other = declareSelfDraw(drawing({ seat: 2, rule: "encore" }).state, 3);
    expect(encore.result!.payments[0]).toBe(Math.floor(plain.result!.payments[0] * 1.5));
    expect(encore.result!.score!.value).toBe(-encore.result!.payments[0]);
    expect(encore.result!.payments.reduce((a, b) => a + b)).toBe(0);
    expect(other.result!.payments).toEqual(plain.result!.payments);
  });

  it("take two gems behind cold iron, and just win from a player with one", () => {
    for (const [gems, left] of [[3, 1], [1, null]] as const) {
      const room = drawing({ seat: 3, rule: "iron" });
      room.run!.gems = gems;
      room.lastStepAt = 0;
      drain(room, 1e9);
      if (left === null) {
        expect(room.state.result?.winner).toBe(3);
        continue;
      }
      expect(tableView(room).threat).toMatchObject({ seat: 3, gems: IRON_GEMS });
      play(room, { type: "threat", dismiss: true }, 1e9);
      expect(room.run!.gems).toBe(left);
      expect(room.state.log.at(-1)!.text).toContain("spends 2 gems");
    }
  });

  it("stay in the hand when the wall runs out, if theirs is that rule", () => {
    const state = createGame({ seed: 5, config: { ...DEFAULT_RULES, boss: { seat: 3, rule: "crown" } } });
    const spent = {
      ...state,
      wall: [],
      aside: [],
      turn: 0 as const,
      players: state.players.map((p) => ({ ...p, flowers: p.seat === 3 ? tiles("f1 f2 f3") : p.seat === 2 ? tiles("f4") : [] })),
    };
    expect(atRisk(spent.players, 0, spent.config)).toEqual([2]);
    expect(atRisk(spent.players, 0, DEFAULT_RULES)).toEqual([3]);
    const thrown = discard(spent, 0, spent.players[0].hand[0].id);
    const gone = (s: GameState) => advanceTurn({ ...s, phase: "action", pendingClaims: [] }).players.flatMap((p) => (p.out ? [p.seat] : []));
    expect(gone(thrown)).toEqual([2]);
    expect(gone({ ...thrown, config: DEFAULT_RULES })).toEqual([3]);
    // Level at the top, any of them might be the one.
    expect(atRisk(state.players.map((p) => ({ ...p, flowers: [], melds: [] })), 0, DEFAULT_RULES)).toEqual([1, 2, 3]);
  });
});
