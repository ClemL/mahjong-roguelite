import { describe, expect, it } from "vitest";
import { greedyAi } from "../ai";
import { stepTable } from "../controller";
import { type GameState, answerClaim, claimTurn, createGame, declareAddedKong, declareConcealedKong, declareSelfDraw, discard, nextHand } from "../engine";
import { emptyStats } from "../gameStats";
import { createRng } from "../rng";
import { DEFAULT_RULES, STARTING_CHIPS } from "../rules";
import { beginRounds, newRun, runView, settleRound } from "../run";
import type { Meld } from "../melds";
import type { Tile } from "../tiles";
import { WON_HANDS_KEPT, type WonHand, tryOn, worthWith } from "../tryOn";
import type { UpgradeId } from "../upgrades";

const tiles = (codes: string, from = 0): Tile[] => codes.split(" ").map((code, i) => ({ id: `${code}-${from + i}`, code }));
const pung = (code: string): Meld => ({ type: "pung", concealed: false, tiles: tiles(`${code} ${code} ${code}`, 40) });

const hand = (extra: Partial<WonHand> = {}): WonHand => ({
  round: 1,
  handNumber: 1,
  concealed: tiles("m1 m2 m3 p4 p5 p6 s7 s8 s9 m5 m5"),
  melds: [pung("dr")],
  flowers: tiles("f1", 50),
  winningTile: "m5",
  seat: 1,
  dealer: 0,
  roundWind: "we",
  selfDrawn: false,
  robbingKong: false,
  onKongReplacement: false,
  onLastTile: false,
  ...extra,
});

const at = (limitFaan: number) => ({ config: DEFAULT_RULES, limitFaan });

describe("trying an upgrade on a hand that was won", () => {
  it("says what it would add, and what is paid of that in the round to come", () => {
    const { before, after, gains } = tryOn(hand(), "dragons", [], at(5));
    expect(before).toEqual({ faan: 1, paid: 1, short: false });
    expect(after).toEqual({ faan: 4, paid: 4, short: false });
    expect(gains.map((p) => [p.key, p.faan])).toEqual([["upgrade:dragons", 3]]);
    expect(tryOn(hand(), "dragons", [], at(3)).after).toMatchObject({ faan: 4, paid: 3 });
  });

  it("counts a synergy it would complete as its own doing", () => {
    const { before, after, gains } = tryOn(hand(), "dragons", ["redDragon"], at(7));
    expect(before.faan).toBe(4);
    expect(after.faan).toBe(9);
    expect(gains.map((p) => p.key)).toEqual(["upgrade:dragons", "synergy:court"]);
  });

  it("goes on saying what it added once it is bought", () => {
    const owned: UpgradeId[] = ["redDragon"];
    expect(tryOn(hand(), "dragons", [...owned, "dragons"], at(7))).toEqual(tryOn(hand(), "dragons", owned, at(7)));
  });

  it("adds nothing for one that helps with objectives", () => {
    const { before, after, gains } = tryOn(hand(), "heavyHand", [], at(5));
    expect(after).toEqual(before);
    expect(gains).toEqual([]);
  });

  it("says so when the hand would be too little to win with", () => {
    const bare = hand({ melds: [{ ...pung("s2") }] });
    const config = { ...DEFAULT_RULES, minFaan: 1 };
    expect(worthWith(bare, [], { config, limitFaan: 3 }).short).toBe(true);
    expect(worthWith(bare, ["pearl"], { config, limitFaan: 3 }).short).toBe(false);
  });
});

/** A round played through, with somebody in the player's chair who plays as the computer would. */
function play(seed: number, upgrades: UpgradeId[]): GameState {
  const rng = createRng(seed);
  let state = createGame({ seed, upgrades });
  for (let steps = 0; state.phase !== "gameOver"; steps++) {
    if (steps > 4000) throw new Error("The round never ended");
    const before = state;
    state = state.phase === "handOver" ? nextHand(state) : stepTable(state, rng);
    if (state !== before) continue;
    const claim = claimTurn(state);
    if (state.phase === "claiming" && claim) {
      state = answerClaim(state, 0, greedyAi.chooseClaim(state, 0, claim.options, rng)?.id ?? null);
      continue;
    }
    const move = greedyAi.chooseTurnAction(state, 0, rng);
    if (move.type === "discard") state = discard(state, 0, move.tileId);
    else if (move.type === "win") state = declareSelfDraw(state, 0);
    else state = move.option.kind === "concealed" ? declareConcealedKong(state, 0, move.option.code) : declareAddedKong(state, 0, move.option.code);
  }
  return state;
}

describe("the hands a run keeps", () => {
  it("are the player's wins and nobody else's, and score again as they did", () => {
    let wins = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const upgrades: UpgradeId[] = ["pearl", "selfDraw", "thanks", "stones"];
      const state = play(seed, upgrades);
      const mine = state.history.flatMap((h) => [
        ...(h.type === "win" && h.winner === 0 ? [{ handNumber: h.handNumber, faan: h.faan }] : []),
        ...(h.alsoWon ?? []).filter((o) => o.winner === 0).map((o) => ({ handNumber: h.handNumber, faan: o.faan })),
      ]);
      const kept = (state.won ?? []).map((won) => ({
        handNumber: won.handNumber,
        faan: worthWith({ ...won, round: 1 }, upgrades, { config: state.config, limitFaan: state.config.limitFaan }).faan,
      }));
      expect(kept).toEqual(mine);
      wins += mine.length;
    }
    expect(wins).toBeGreaterThan(2);
  });

  it("go with the run from round to round, the newest of them, and are sent only with the shop", () => {
    const run = newRun(7, "p", 0);
    beginRounds(run);
    run.objectives = [];
    const { round: _, ...won } = hand();
    const state = { ...createGame({ seed: 1 }), won: Array.from({ length: WON_HANDS_KEPT }, (_, i) => ({ ...won, handNumber: i + 1 })) };
    const view = () => runView(run, 0, state, emptyStats(), 0);
    expect(view().wonHands).toEqual([]);
    settleRound(run, 0, state, emptyStats(), 1);
    expect(view().wonHands).toHaveLength(WON_HANDS_KEPT);
    run.round = 2;
    settleRound(run, 0, { ...state, won: [won] }, emptyStats(), 2);
    expect(view().wonHands).toHaveLength(WON_HANDS_KEPT);
    expect(view().wonHands.at(-1)).toMatchObject({ round: 2, handNumber: 1 });
    expect(view().wonHands[0]).toMatchObject({ round: 1, handNumber: 2 });
    run.status = "playing";
    expect(view().wonHands).toEqual([]);
    expect(run.purse).toBe(2 * STARTING_CHIPS);
  });
});
