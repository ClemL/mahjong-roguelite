import { describe, expect, it } from "vitest";
import {
  type GameState,
  claimTurn,
  createGame,
  discard,
  selfDrawScore,
  setSacredDiscard,
  setSevenPairs,
  thrownCodes,
  waitsAfterDiscard,
} from "../engine";
import { DEFAULT_RULES, type RuleConfig, ruleNotes } from "../rules";
import { type WinContext, scoreHand } from "../scoring";
import { analyzeShape, arrangeWinningHand, isSevenPairs } from "../winning";
import type { Seat, Tile, TileCode } from "../tiles";

const codes = (spec: string): TileCode[] => spec.split(" ");
const tiles = (prefix: string, spec: string): Tile[] =>
  spec.split(" ").map((code, i) => ({ id: `${prefix}${i}`, code }));

function ctx(spec: string, config: Partial<RuleConfig>, overrides: Partial<WinContext> = {}): WinContext {
  const concealed = tiles("c", spec);
  return {
    concealed,
    melds: [],
    flowers: [],
    winningTile: concealed[concealed.length - 1].code,
    seat: 0,
    roundWind: "we",
    selfDrawn: false,
    robbingKong: false,
    onKongReplacement: false,
    onLastTile: false,
    config: { ...DEFAULT_RULES, ...config },
    ...overrides,
  };
}

const keys = (result: ReturnType<typeof scoreHand>) => (result?.patterns ?? []).map((p) => p.key).sort();

describe("seven pairs (七對子)", () => {
  const PAIRS = "m1 m1 m4 m4 p2 p2 p7 p7 s3 s3 s8 s8 we we";

  it("is off by default, as in Hong Kong old style", () => {
    expect(DEFAULT_RULES.sevenPairs).toBe(false);
    expect(analyzeShape(codes(PAIRS), [])).toBeNull();
    expect(scoreHand(ctx(PAIRS, {}))).toBeNull();
  });

  it("wins for its faan, plus what reads off the tiles, at a table that plays it", () => {
    const result = scoreHand(ctx(PAIRS, { sevenPairs: true }));
    expect(keys(result)).toEqual(["concealedHand", "noBonus", "sevenPairs"]);
    expect(result?.faan).toBe(DEFAULT_RULES.faan.sevenPairs + 2);

    const flush = scoreHand(ctx("p1 p1 p3 p3 p4 p4 p6 p6 p7 p7 p9 p9 dr dr", { sevenPairs: true }));
    expect(keys(flush)).toContain("halfFlush");
  });

  it("does not count four of a kind as two pairs", () => {
    expect(isSevenPairs(codes("m1 m1 m1 m1 p2 p2 p7 p7 s3 s3 s8 s8 we we"))).toBe(false);
  });

  it("needs a fully concealed hand", () => {
    const meld = { type: "pung" as const, tiles: tiles("k", "dg dg dg"), concealed: false, claimedFrom: 1 as Seat };
    expect(analyzeShape(codes("m1 m1 m4 m4 p2 p2 p7 p7 s3 s3 we"), [meld], { sevenPairs: true })).toBeNull();
  });

  it("takes whichever reading scores more when the tiles also split into sets", () => {
    // 11 22 33 55 66 77 99 Dots: four chows and a pair, or seven pairs — both full flushes.
    const both = "p1 p1 p2 p2 p3 p3 p5 p5 p6 p6 p7 p7 p9 p9";
    const shape = analyzeShape(codes(both), [], { sevenPairs: true });
    expect(shape?.decompositions.length).toBeGreaterThan(0);
    expect(shape?.sevenPairs).toBe(true);
    const result = scoreHand(ctx(both, { sevenPairs: true }));
    // All Sequences is worth 1; Seven Pairs is worth 4.
    expect(keys(result)).toContain("sevenPairs");
    expect(arrangeWinningHand(codes(both), [], false, { sevenPairs: true }, true).loose).toHaveLength(14);
  });

  it("counts toward waits, and the table can turn it on mid-hand", () => {
    let state = createGame({ seed: 3 });
    state.players[0].hand = tiles("e", "m1 m1 m4 m4 p2 p2 p7 p7 s3 s3 s8 s8 we ww");
    state.players[0].melds = [];
    state.players[0].flowers = [];
    state.turn = 0;
    state.phase = "action";
    state.drawnTileId = "e13";
    expect(waitsAfterDiscard(state, 0, "e13")).toEqual([]);
    expect(selfDrawScore(state, 0)).toBeNull();
    state = setSevenPairs(state, true);
    expect(waitsAfterDiscard(state, 0, "e13")).toEqual(["we"]);
    state.players[0].hand = tiles("e", "m1 m1 m4 m4 p2 p2 p7 p7 s3 s3 s8 s8 we we");
    expect(selfDrawScore(state, 0)?.patterns.map((p) => p.key)).toContain("sevenPairs");
  });

  it("is written into the rule notes only when in play", () => {
    const winning = (c: RuleConfig) => ruleNotes(c).find((n) => n.title === "Winning hand")!.body;
    expect(winning(DEFAULT_RULES)).not.toContain("七對子");
    expect(winning({ ...DEFAULT_RULES, sevenPairs: true })).toContain("七對子");
  });
});

describe("sacred discard (現打)", () => {
  /** South waits on 5 Characters; East is about to throw one. */
  function southWaiting(sacredDiscard: boolean, southThrew: TileCode | null): GameState {
    let state = createGame({ seed: 7, config: { ...DEFAULT_RULES, minFaan: 0, sacredDiscard } });
    for (const p of state.players) {
      p.isHuman = false;
      p.flowers = [];
      p.melds = [];
      p.discards = [];
    }
    state.turn = 0;
    state.phase = "action";
    state.players[0].hand = tiles("e", "m5 p9 s9");
    state.players[1].hand = tiles("s", "m1 m2 m3 m4 m6 p1 p2 p3 s1 s2 s3 dr dr");
    state.players[2].hand = tiles("w", "p1 p9 s1 s9 we ws ww dr dg dw m1 m9 p5");
    state.players[3].hand = tiles("n", "p1 p9 s1 s9 we ws ww dr dg dw m1 m9 p5");
    if (southThrew) state.players[1].discards = tiles("sd", southThrew);
    state.drawnTileId = "e0";
    state = discard(state, 0, "e0");
    return state;
  }

  const southCanWin = (state: GameState) =>
    state.pendingClaims.some((c) => c.seat === 1 && c.options.some((o) => o.type === "win"));

  it("is off by default, as in Hong Kong", () => {
    expect(DEFAULT_RULES.sacredDiscard).toBe(false);
    expect(southCanWin(southWaiting(false, "m5"))).toBe(true);
  });

  it("bars a win off a discard of a tile the player has thrown", () => {
    expect(southCanWin(southWaiting(true, "m5"))).toBe(false);
    // Any other tile in the pond does not matter.
    const open = southWaiting(true, "m9");
    expect(southCanWin(open)).toBe(true);
    expect(claimTurn(open)?.seat).toBe(1);
  });

  it("remembers a thrown tile someone else claimed", () => {
    const state = createGame({ seed: 7 });
    for (const p of state.players) {
      p.discards = [];
      p.melds = [];
    }
    const claimed = tiles("x", "m4 m5 m6");
    state.players[2].melds = [
      { type: "chow", tiles: claimed, concealed: false, claimedFrom: 1, claimedTileId: "x1" },
    ];
    expect([...thrownCodes(state, 1)]).toEqual(["m5"]);
  });

  it("still lets the player win by self-draw", () => {
    let state = createGame({ seed: 7, config: { ...DEFAULT_RULES, minFaan: 0, sacredDiscard: true } });
    const p = state.players[0];
    p.flowers = [];
    p.melds = [];
    p.discards = tiles("d", "m5");
    p.hand = tiles("e", "m1 m2 m3 m4 m5 m6 p1 p2 p3 s1 s2 s3 dr dr");
    state.turn = 0;
    state.phase = "action";
    state.drawnTileId = "e4";
    expect(selfDrawScore(state, 0)).not.toBeNull();
    state = setSacredDiscard(state, false);
    expect(state.config.sacredDiscard).toBe(false);
  });

  it("is written into the rule notes only when in play", () => {
    const winning = (c: RuleConfig) => ruleNotes(c).find((n) => n.title === "Winning hand")!.body;
    expect(winning(DEFAULT_RULES)).not.toContain("現打");
    expect(winning({ ...DEFAULT_RULES, sacredDiscard: true })).toContain("現打");
  });
});
