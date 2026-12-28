import { describe, expect, it } from "vitest";
import { begin, dealt, phoneView, playOut, runOn, sit, empty, tableView } from "@/components/__tests__/fixtures";
import { randomAi, strategyFor } from "../ai";
import type { CharmId } from "../charms";
import { needsTurnAdvance } from "../controller";
import {
  type GameState,
  advanceTurn,
  answerClaim,
  canRedraw,
  canSwap,
  claimTurn,
  createGame,
  declareAddedKong,
  declareConcealedKong,
  declareSelfDraw,
  discard,
  dismissWin,
  nextHand,
  redraw,
  resolveClaims,
  selfDrawScore,
  tradeOptions,
  tradeSet,
  turnActions,
} from "../engine";
import type { Meld } from "../melds";
import { replaySteps } from "../replay";
import { createRng } from "../rng";
import { PLAYER_SEAT, type Room, advance, drain, nextMoveAt, play, startRun } from "../room";
import { DEFAULT_RULES, MINI_WALL, limitFaanFor } from "../rules";
import { createRound } from "../run";
import { type Seat, type Tile, type TileCode, flowerOwner, isFlower, rankOf } from "../tiles";

const T0 = 1_000_000;

/**
 * A table where every hand is given in codes, and the rest of the set is the
 * wall. Seat 0 is the player and the dealer.
 */
function laid({
  hands,
  melds = [[], [], [], []],
  flowers = [[], [], [], []],
  ponds = [[], [], [], []],
  turn = 1,
  drawn = null,
  charm = null,
}: {
  hands: TileCode[][];
  melds?: { type: Meld["type"]; codes: TileCode[]; from?: Seat; concealed?: boolean }[][];
  flowers?: TileCode[][];
  ponds?: TileCode[][];
  turn?: Seat;
  drawn?: TileCode | null;
  charm?: CharmId | null;
}): GameState {
  const state = createGame({ seed: 5, charm });
  const left = [...state.wall, ...state.players.flatMap((p) => [...p.hand, ...p.flowers])];
  const take = (code: TileCode): Tile => left.splice(left.findIndex((t) => t.code === code), 1)[0];
  for (const p of state.players) {
    p.hand = hands[p.seat].map(take);
    p.melds = melds[p.seat].map(({ type, codes, from, concealed = false }) => ({ type, tiles: codes.map(take), concealed, claimedFrom: from }));
    p.flowers = flowers[p.seat].map(take);
    p.discards = ponds[p.seat].map(take);
    p.taken = [];
  }
  state.wall = left;
  state.turn = turn;
  state.drawnTileId = drawn ? state.players[turn].hand.filter((t) => t.code === drawn).at(-1)!.id : null;
  state.lastDiscard = null;
  state.pendingClaims = [];
  state.phase = "action";
  return state;
}

function whole(state: GameState): void {
  const tiles = [
    ...state.wall,
    ...(state.aside ?? []),
    ...state.players.flatMap((p) => [...p.hand, ...p.melds.flatMap((m) => m.tiles), ...p.flowers, ...p.discards]),
  ];
  expect(new Set(tiles.map((t) => t.id)).size).toBe(144);
  expect(tiles).toHaveLength(144);
}

const IDLE: TileCode[] = ["m1", "m4", "m7", "p1", "p4", "p7", "s1", "s4", "s7", "we", "ws", "ww", "wn"];
/** Four pungs and one of a pair: anything it wins on is worth all pungs and more. */
const PUNGS: TileCode[] = ["m2", "m2", "m2", "p5", "p5", "p5", "s8", "s8", "s8", "p9", "p9", "p9", "dr"];
/** Waiting on m9 with two chows claimed and nothing else: one faan at most, for its one flower. */
const CHEAP = { hand: ["p2", "p3", "p4", "m8", "m7", "s5", "s5"] as TileCode[], melds: [
  { type: "chow" as const, codes: ["s2", "s3", "s4"], from: 0 as Seat },
  { type: "pung" as const, codes: ["p8", "p8", "p8"], from: 0 as Seat },
] };

describe("the computer’s two faan", () => {
  it("keeps the computer from a one-faan win the player may take", () => {
    const cheap = (seat: 0 | 1) => {
      const hands: TileCode[][] = [IDLE, IDLE, ["m1", "m4"], ["m1", "m4"]];
      const melds: { type: Meld["type"]; codes: TileCode[]; from?: Seat }[][] = [[], [], [], []];
      hands[seat] = [...CHEAP.hand, "m9"];
      melds[seat] = CHEAP.melds;
      return laid({ hands, melds, flowers: [["f2"], ["f1"], [], []], turn: seat, drawn: "m9" });
    };
    // One faan, for drawing it themselves.
    expect(selfDrawScore(cheap(0), 0)?.faan).toBe(1);
    expect(selfDrawScore(cheap(1), 1)).toBeNull();
    const two = cheap(1);
    two.players[1].isHuman = true;
    expect(selfDrawScore(two, 1)?.faan).toBe(1);
  });

  it("holds over whole hands", () => {
    const ai = strategyFor("normal");
    for (let seed = 1; seed <= 40; seed += 1) {
      let state = createGame({ seed });
      const rng = createRng(seed);
      for (let step = 0; state.phase !== "handOver" && step < 2000; step += 1) state = auto(state, ai, rng);
      if (state.result?.type === "win" && state.result.winner !== PLAYER_SEAT) expect(state.result.score!.faan).toBeGreaterThanOrEqual(2);
    }
  });
});

/** One step with every seat, the player’s too, played by the computer. */
function auto(state: GameState, ai: ReturnType<typeof strategyFor>, rng: ReturnType<typeof createRng>): GameState {
  if (state.phase === "claiming") {
    const turn = claimTurn(state);
    return turn ? answerClaim(state, turn.seat, ai.chooseClaim(state, turn.seat, turn.options, rng)?.id ?? null) : resolveClaims(state, []);
  }
  if (needsTurnAdvance(state)) return advanceTurn(state);
  const move = ai.chooseTurnAction(state, state.turn, rng);
  if (move.type === "win") return declareSelfDraw(state, state.turn);
  if (move.type === "discard") return discard(state, state.turn, move.tileId);
  return (move.option.kind === "concealed" ? declareConcealedKong : declareAddedKong)(state, state.turn, move.option.code);
}

describe("turning a win away", () => {
  it("swaps a drawn winner for a tile from the wall, and its owner plays on", () => {
    const state = laid({ hands: [IDLE, [...PUNGS, "dr"], [], []], drawn: "dr" });
    expect(selfDrawScore(state, 1)).not.toBeNull();
    const after = dismissWin(state, 1, 0);
    whole(after);
    expect(after.players[1].hand).toHaveLength(14);
    expect(after.wall.some((t) => t.id === state.drawnTileId)).toBe(true);
    expect(after).toMatchObject({ phase: "action", turn: 1, result: null });
    const fresh = after.players[1].hand.find((t) => t.id === after.drawnTileId)!;
    expect(state.wall.some((t) => t.id === fresh.id)).toBe(true);
    // The log is public: it may say what was turned away, never what was drawn instead.
    const said = after.log.at(-1)!;
    expect(said).toMatchObject({ seat: 0, play: { kind: "swap", tiles: ["dr"], denied: 1 } });
    expect(turnActions(after, 1).canDiscard).toBe(true);
  });

  it("puts another tile in the pond for a discard, and asks everybody about that one", () => {
    let claimed = 0;
    for (let i = 0; i < 40; i += 1) {
      const start = laid({ hands: [[...IDLE, "dr"], PUNGS, IDLE.slice(0, 1), IDLE.slice(0, 1)], turn: 0, drawn: "dr" });
      start.logSeq += i;
      const state = discard(start, 0, start.drawnTileId!);
      expect(claimTurn(state)).toMatchObject({ seat: 1, options: [{ type: "win" }] });
      const after = dismissWin(state, 1, 0);
      whole(after);
      expect(after.players[0].discards).toHaveLength(1);
      expect(after.lastDiscard!.tile.id).toBe(after.players[0].discards[0].id);
      expect(after.lastDiscard!.tile.id).not.toBe(state.lastDiscard!.tile.id);
      expect(isFlower(after.lastDiscard!.tile.code)).toBe(false);
      expect(after.phase).toBe(after.pendingClaims.length > 0 ? "claiming" : "action");
      claimed += after.pendingClaims.length;
      const steps = replaySteps(after.log, after.handNumber);
      expect(steps.at(-1)!.ponds[0]).toEqual([after.lastDiscard!.tile.code]);
    }
    expect(claimed).toBeGreaterThan(0);
  });

  it("leaves a robbed kong unmade, and its owner to throw a tile", () => {
    const wait: TileCode[] = ["m2", "m2", "m2", "p5", "p5", "p5", "s8", "s8", "s8", "p9", "p9", "m3", "m4"];
    const start = laid({
      hands: [["m5", ...IDLE.slice(3)], wait, [], []],
      melds: [[{ type: "pung", codes: ["m5", "m5", "m5"], from: 3 }], [], [], []],
      turn: 0,
      drawn: "m5",
    });
    const state = declareAddedKong(start, 0, "m5");
    expect(state).toMatchObject({ phase: "claiming", pendingClaims: [{ seat: 1 }] });
    const after = dismissWin(state, 1, 0);
    whole(after);
    expect(after.players[0].melds[0]).toMatchObject({ type: "pung" });
    expect(after.players[0].hand).toHaveLength(11);
    expect(after).toMatchObject({ phase: "action", turn: 0, robbingKongTile: null, lastDiscard: null });
    expect(turnActions(after, 0).canDiscard).toBe(true);
  });

  it("does nothing with no tile in the wall to give", () => {
    const state = laid({ hands: [IDLE, [...PUNGS, "dr"], [], []], drawn: "dr" });
    state.wall = state.wall.filter((t) => isFlower(t.code));
    expect(dismissWin(state, 1, 0)).toBe(state);
  });

  it("keeps every tile, set and chip in order over whole hands of it, whatever the perk", () => {
    const ai = strategyFor("normal");
    const seen = { swap: 0, trade: 0, flower: 0, redraw: 0, far: 0 };
    const charms: (CharmId | null)[] = [null, "trade", "thief", "redraw", "reach", "bouquet"];
    for (let seed = 1; seed <= 60; seed += 1) {
      const rng = createRng(seed);
      let state = createGame({ seed, charm: charms[seed % charms.length] });
      let spent = 0;
      for (let step = 0; state.phase !== "handOver" && step < 3000; step += 1) {
        const turn = claimTurn(state);
        const winner =
          turn?.options[0].type === "win" ? turn.seat : state.phase === "action" && !state.lastDiscard && selfDrawScore(state, state.turn) ? state.turn : null;
        if (winner !== null && winner !== PLAYER_SEAT && spent < 4) {
          state = dismissWin(state, winner, PLAYER_SEAT);
          spent += 1;
          seen.swap += 1;
        } else if (canRedraw(state, PLAYER_SEAT)) {
          const before = state;
          state = redraw(state, PLAYER_SEAT);
          // The table hears that it happened, never which tiles.
          expect(state.log.at(-1)).toMatchObject({ seat: PLAYER_SEAT, play: { kind: "redraw", tiles: [] } });
          expect(canRedraw(state, PLAYER_SEAT)).toBe(false);
          expect(state.players[0].hand).toHaveLength(before.players[0].hand.length);
          seen.redraw += 1;
        } else if (tradeOptions(state, PLAYER_SEAT).length > 0) {
          const [first] = tradeOptions(state, PLAYER_SEAT);
          state = tradeSet(state, PLAYER_SEAT, first.seat, first.index);
          expect(tradeOptions(state, PLAYER_SEAT)).toEqual([]);
          seen.trade += 1;
        } else state = auto(state, ai, rng);
        whole(state);
        for (const p of state.players) {
          const extra = state.phase === "handOver" ? [0, 1] : state.phase === "action" && !state.lastDiscard && state.turn === p.seat ? [1] : state.robbingKongTile && state.lastDiscard?.from === p.seat ? [1] : [0];
          expect(extra).toContain(p.hand.length + 3 * p.melds.length - 13);
          for (const m of p.melds.filter((x) => x.type === "chow")) {
            expect(new Set(m.tiles.map((t) => t.code[0])).size).toBe(1);
            const ranks = m.tiles.map((t) => rankOf(t.code)).sort();
            expect([ranks[1] - ranks[0], ranks[2] - ranks[1]]).toEqual([1, 1]);
            if (p.seat === PLAYER_SEAT && m.claimedFrom !== 3) seen.far += 1;
          }
        }
      }
      expect(state.phase).toBe("handOver");
      expect(state.scores.reduce((a, b) => a + b, 0)).toBe(0);
      seen.flower += state.log.filter((e) => e.play?.kind === "flower").length;
      // A replay ends with the table as it was left.
      const last = replaySteps(state.log, state.handNumber).at(-1)!;
      for (const p of state.players) {
        expect(last.sets[p.seat].map((s) => s.tiles.join()).sort()).toEqual(p.melds.map((m) => m.tiles.map((t) => t.code).join()).sort());
      }
    }
    for (const [what, times] of Object.entries(seen)) expect(times, what).toBeGreaterThan(0);
  });
});

describe("the wall running out", () => {
  const SET = (code: TileCode, from: Seat = 0) => ({ type: "pung" as const, codes: [code, code, code], from });

  /** Seat 0 has just thrown, nobody can claim it, and there is nothing left to draw. */
  function spent(melds: Parameters<typeof laid>[0]["melds"], flowers: TileCode[][] = [[], [], [], []]): GameState {
    const state = laid({ hands: [["m1", "m9"], ["p1", "p9"], ["s1", "s9"], ["wn", "ww"]], melds, flowers, turn: 0 });
    // What the test laid out nowhere is as good as thrown.
    state.players[0].discards = state.wall;
    state.wall = [];
    return discard(state, 0, state.players[0].hand[0].id);
  }

  it("knocks out the computer with the most face up, and plays on with their tiles past their chair", () => {
    const state = spent([[SET("dr", 1), SET("dg", 1), SET("dw", 1)], [SET("m5"), SET("p5")], [SET("s5")], []], [[], [], ["f1", "f2"], []]);
    expect(state.phase).toBe("action");
    const after = advanceTurn(state);
    whole(after);
    // Not the player, who has more on show, and not seat 2, whose flowers count but not enough.
    expect(after.players.map((p) => p.out === true)).toEqual([false, true, false, false]);
    expect(after.players[1]).toMatchObject({ hand: [], melds: [], flowers: [] });
    expect(after.wall.length + 1).toBe(8);
    expect(after).toMatchObject({ phase: "action", turn: 2, lastTileInPlay: false });
    expect(after.log.at(-1)).toMatchObject({ seat: 1, play: { kind: "out", tiles: [] } });
    expect(replaySteps(after.log, after.handNumber).at(-1)!.sets[1]).toEqual([]);
    // Seat 2 comes straight after the player now, so a chow is theirs to claim.
    expect(nextHand({ ...after, phase: "handOver", result: null }).players.some((p) => p.out)).toBe(false);
  });

  it("counts flowers, and settles a tie by who plays next", () => {
    const flowery = advanceTurn(spent([[], [SET("m5")], [SET("s5")], []], [[], [], ["f1"], []]));
    expect(flowery.players[2].out).toBe(true);
    expect(advanceTurn(spent([[], [SET("m5")], [SET("s5")], []])).players[1].out).toBe(true);
  });

  it("washes the hand out only once all three are gone, and the player never is", () => {
    const ai = randomAi;
    let washed = 0;
    let gone = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      let state = createGame({ seed });
      const rng = createRng(seed);
      for (let step = 0; state.phase !== "handOver" && step < 4000; step += 1) {
        state = auto(state, ai, rng);
        whole(state);
        expect(state.players[0].out ?? false).toBe(false);
        if (state.phase === "action") expect(state.players[state.turn].out ?? false).toBe(false);
        for (const p of state.players.filter((x) => x.out)) {
          expect([p.hand, p.melds, p.flowers]).toEqual([[], [], []]);
          expect(state.pendingClaims.some((c) => c.seat === p.seat)).toBe(false);
        }
      }
      expect(state.phase).toBe("handOver");
      expect(state.scores.reduce((a, b) => a + b, 0)).toBe(0);
      const outs = state.players.filter((p) => p.out).length;
      gone += outs;
      if (state.result!.type === "washout") {
        washed += 1;
        expect(outs).toBe(3);
      }
    }
    expect(washed).toBeGreaterThan(0);
    expect(gone).toBeGreaterThan(12);
  });

  it("tells both screens who is out, and neither what they were holding", () => {
    const room = dealt(3, T0);
    const held = room.state.players[1].hand.map((t) => t.id);
    const { hand } = room.state.players[1];
    room.state.wall = [...room.state.wall, ...hand];
    Object.assign(room.state.players[1], { hand: [], out: true });
    for (const view of [tableView(room, T0), phoneView(room, T0)]) {
      expect(view.players.map((p) => p.out)).toEqual([false, true, false, false]);
      for (const id of held) expect(JSON.stringify(view)).not.toContain(`"${id}"`);
    }
  });
});

describe("the mini wall", () => {
  it("leaves that many to draw once everyone is dealt in, and sets the rest aside unseen", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const room = dealt(seed, T0);
      const { state } = room;
      whole(state);
      // One has gone to the dealer already, and a flower drawn as it takes another.
      expect(state.wall.length).toBeLessThan(MINI_WALL);
      expect(state.wall.length).toBeGreaterThan(MINI_WALL - 6);
      expect(state.aside!.length).toBeGreaterThan(10);
      for (const view of [tableView(room, T0), phoneView(room, T0)]) {
        const wire = JSON.stringify(view);
        expect(view.wallCount).toBe(state.wall.length);
        expect(wire).not.toContain('"aside"');
        for (const t of state.aside!) expect(wire).not.toContain(`"${t.id}"`);
      }
    }
  });

  it("is dealt afresh every hand, and is the whole wall for a table without one", () => {
    const { state } = dealt(3, T0);
    const next = nextHand({ ...state, phase: "handOver", result: { type: "washout", winner: null, from: null, score: null, payments: [0, 0, 0, 0], dealerKeeps: false } });
    whole(next);
    expect(next.aside!.length).toBeGreaterThan(10);
    expect(createGame({ seed: 3 }).aside).toEqual([]);
  });

  it("still has a tile for a gem to swap when it is down to nothing", () => {
    const { room, at } = threatened();
    room.state.aside = [...room.state.aside!, ...room.state.wall];
    room.state.wall = [];
    expect(canSwap(room.state)).toBe(true);
    const { length } = room.state.aside;
    const denied = dismissWin(room.state, room.threat!.seat, PLAYER_SEAT);
    whole(denied);
    expect(denied.aside).toHaveLength(length);
    expect(at).toBeGreaterThan(0);
  });
});

describe("the newer perks", () => {
  it("deals the Dragon’s Whisker a pair of dragons in every hand its owner deals, and no other", () => {
    let others = 0;
    let lucky = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const state = createGame({ seed, charm: "whisker", config: { ...DEFAULT_RULES, miniWall: MINI_WALL } });
      whole(state);
      const paired = (seat: number) => ["dr", "dg", "dw"].some((d) => state.players[seat].hand.filter((t) => t.code === d).length >= 2);
      expect(paired(0), `seed ${seed}`).toBe(true);
      expect(state.players.map((p) => p.hand.length)).toEqual([14, 13, 13, 13]);
      if (paired(1)) others += 1;
      // The deal has passed to South: this hand is only luck.
      const passed = nextHand({ ...state, phase: "handOver", result: { type: "washout", winner: null, from: null, score: null, payments: [0, 0, 0, 0], dealerKeeps: false } });
      expect(passed.dealer).toBe(1);
      const held = passed.players[0].hand.map((t) => t.code);
      if (["dr", "dg", "dw"].some((d) => held.filter((code) => code === d).length >= 2)) lucky += 1;
    }
    expect(lucky).toBeLessThan(20);
    expect(others).toBeLessThan(20);
  });

  it("halves what the Paper Umbrella pays for an opponent’s own draw, and nothing else", () => {
    const own = laid({ hands: [[], [...PUNGS, "dr"], [], []], turn: 1, drawn: "dr" });
    const full = declareSelfDraw(own, 1);
    const dry = declareSelfDraw({ ...own, charm: { id: "umbrella", used: false, trading: null, thrown: null } }, 1);
    expect(dry.scores[0]).toBe(full.scores[0] / 2);
    expect(dry.scores.slice(2)).toEqual(full.scores.slice(2));
    expect(dry.scores.reduce((a, b) => a + b, 0)).toBe(0);
    const mine = laid({ hands: [[...PUNGS, "dr"], [], [], []], turn: 0, drawn: "dr" });
    expect(declareSelfDraw({ ...mine, charm: { id: "umbrella", used: false, trading: null, thrown: null } }, 0).scores).toEqual(declareSelfDraw(mine, 0).scores);
  });

  it("gives the Spoils a gem for everyone knocked out, as the hand is left behind", () => {
    for (const charm of ["spoils", "jewel"] as const) {
      const room = dealt(3, T0);
      room.run!.charm = charm;
      const at = playOut(room, T0);
      room.state.players[1].out = room.state.players[2].out = true;
      room.state.players[3].out = false;
      const { gems } = room.run!;
      advance(room, at);
      expect(room.run!.gems).toBe(gems! + (charm === "spoils" ? 2 : 0));
    }
  });
});

describe("the most a hand pays", () => {
  it("rises after rounds 3 and 6", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 12].map(limitFaanFor)).toEqual([3, 3, 3, 5, 5, 5, 7, 7, 7]);
    const room = dealt(3, T0);
    expect(room.state.config.limitFaan).toBe(3);
    expect(createRound({ ...room.run!, round: 6 }, 0).config.limitFaan).toBe(5);
  });

  it("caps what is paid and not what the hand is worth", () => {
    const state = laid({ hands: [[...PUNGS, "dr"], [], [], []], turn: 0, drawn: "dr" });
    state.config = { ...state.config, limitFaan: 3 };
    const after = declareSelfDraw(state, 0);
    expect(after.scores).toEqual([24, -8, -8, -8]);
    expect(after.history[0].faan).toBeGreaterThan(3);
  });
});

describe("the perks at the table", () => {
  it("steals the player’s own flower for the same tile twice running, once for each pair", () => {
    const start = laid({
      hands: [["wn", "wn", "wn", ...IDLE.slice(0, 11)], [], [], []],
      flowers: [[], ["f2"], ["f5"], ["f1"]],
      turn: 0,
      drawn: "wn",
      charm: "thief",
    });
    const again = (state: GameState): GameState => {
      const next = { ...state, lastDiscard: null, phase: "action" as const, turn: 0 as Seat };
      return discard(next, 0, next.players[0].hand.find((t) => t.code === "wn")!.id);
    };
    const once = again(start);
    expect(once.players[0].flowers).toEqual([]);
    const twice = again(once);
    // From the first round the table who has one; seat 1’s belongs to the South wind.
    expect(twice.players[0].flowers.map((t) => t.code)).toEqual(["f5"]);
    expect(twice.players[2].flowers).toEqual([]);
    expect(twice.log.at(-1)).toMatchObject({ play: { kind: "flower", tiles: ["f5"], from: 2 } });
    whole(twice);
    const thrice = again(twice);
    expect(thrice.players[3].flowers).toHaveLength(1);
  });

  it("takes nothing without the perk, or with nobody holding the right one", () => {
    for (const [charm, held] of [[null, "f1"], ["thief", "f2"]] as const) {
      let state = laid({ hands: [["wn", "wn"], [], [], []], flowers: [[], [held], [], []], turn: 0, charm });
      for (let i = 0; i < 2; i += 1) {
        state = discard({ ...state, lastDiscard: null, phase: "action", turn: 0 }, 0, state.players[0].hand[0].id);
      }
      expect(state.players[1].flowers).toHaveLength(1);
    }
  });

  it("swaps the first chow of a hand for a set on show, and never a concealed kong", () => {
    const start = laid({
      hands: [["m1", "m2", ...IDLE.slice(3)], IDLE.slice(0, 1), [], ["m3", "p1"]],
      melds: [
        [],
        [{ type: "pung", codes: ["dr", "dr", "dr"], from: 2 }],
        [{ type: "kong", codes: ["m9", "m9", "m9", "m9"], concealed: true }],
        [],
      ],
      turn: 3,
      charm: "trade",
    });
    start.drawnTileId = start.players[3].hand[0].id;
    const thrown = discard(start, 3, start.players[3].hand.find((t) => t.code === "m3")!.id);
    const chowed = answerClaim(thrown, 0, claimTurn(thrown)!.options.find((o) => o.type === "chow")!.id);
    const options = tradeOptions(chowed, 0);
    expect(options.map((o) => [o.seat, o.index])).toEqual([[1, 0]]);
    expect(tradeSet(chowed, 0, 2, 0)).toBe(chowed);
    const traded = tradeSet(chowed, 0, 1, 0);
    whole(traded);
    expect(traded.players[0].melds[0].tiles.map((t) => t.code)).toEqual(["dr", "dr", "dr"]);
    expect(traded.players[1].melds[0].type).toBe("chow");
    // Discarding instead lets the chance go.
    const kept = discard(chowed, 0, chowed.players[0].hand[0].id);
    expect(kept.charm).toMatchObject({ used: true, trading: null });
  });

  it("opens every hand the player deals with a flower of theirs, and only those", () => {
    let own = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const [plain, state] = [null, "bouquet" as const].map((charm) => createGame({ seed, charm }));
      const mine = (s: GameState) => s.players[0].flowers.filter((t) => flowerOwner(t.code) === 0).length;
      // None only when the deal had already given both to somebody else.
      if (mine(state) === 0) expect(state.wall.some((t) => flowerOwner(t.code) === 0)).toBe(false);
      expect(mine(state)).toBeGreaterThanOrEqual(mine(plain));
      whole(state);
      own += mine(state) - mine(plain);
      const away = nextHand({ ...state, phase: "handOver", result: { type: "washout", winner: null, from: null, score: null, payments: [0, 0, 0, 0], dealerKeeps: false } });
      expect(away.log.some((e) => e.play?.kind === "flower" && e.play.hand === away.handNumber)).toBe(false);
    }
    expect(own).toBeGreaterThan(0);
  });
});

/** Play on, throwing what was drawn, until somebody is about to win. */
function threatened(): { room: Room; at: number } {
  for (let seed = 1; seed < 60; seed += 1) {
    const room = dealt(seed, T0);
    let at = T0;
    while (room.state.phase !== "handOver") {
      at = runOn(room, at);
      if (room.threat) return { room, at };
      if (room.state.phase === "claiming") play(room, { type: "claim", optionId: null }, at);
      else if (room.state.phase === "action") play(room, { type: "discard", tileId: room.state.drawnTileId ?? room.state.players[0].hand[0].id }, at);
    }
  }
  throw new Error("nobody was about to win");
}

describe("a win at the table", () => {
  it("waits for the player as long as they take, on both screens, and gives no other tile away", () => {
    const { room, at } = threatened();
    expect(nextMoveAt(room)).toBe(0);
    expect(drain(room, at + 3_600_000)).toBe(false);
    for (const view of [tableView(room, at), phoneView(room, at)]) {
      expect(view.threat).toMatchObject({ seat: expect.any(Number), faan: expect.any(Number), cost: expect.any(Number) });
      expect(view.threat!.faan).toBeGreaterThanOrEqual(2);
      expect(view.awaitingClaimSeats).toEqual([PLAYER_SEAT]);
      const wire = JSON.stringify(view);
      for (const p of room.state.players.slice(1)) for (const t of p.hand) expect(wire).not.toContain(`"${t.id}"`);
      for (const t of room.state.wall) expect(wire).not.toContain(`"${t.id}"`);
    }
    expect(tableView(room, at).charmMoves).toBeNull();
    expect(() => play(room, { type: "claim", optionId: null }, at)).toThrow(/about to win/);
  });

  it("costs what the player was told if it stands, and a gem if it does not", () => {
    const stands = threatened();
    const { cost, seat, faan } = stands.room.threat!;
    play(stands.room, { type: "threat", dismiss: false }, stands.at);
    expect(stands.room.state.result).toMatchObject({ type: "win", winner: seat, score: { scoredFaan: faan } });
    expect(stands.room.state.scores[0]).toBe(0 - cost);
    expect(stands.room.run!.gems).toBe(2);
    expect(() => play(stands.room, { type: "threat", dismiss: false }, stands.at)).toThrow(/Nobody is about to win/);

    const { room, at } = threatened();
    play(room, { type: "threat", dismiss: true }, at);
    expect(room.run!.gems).toBe(1);
    expect(room.state.phase).not.toBe("handOver");
    const wire = JSON.stringify(tableView(room, at));
    for (const p of room.state.players) for (const t of p.hand) expect(wire).not.toContain(`"${t.id}"`);
    drain(room, at);
    whole(room.state);
  });

  it("asks nothing of a player with no gem left, and the win stands", () => {
    const { room, at } = threatened();
    // As the table was before it stopped to ask.
    room.threat = null;
    room.run!.gems = 0;
    runOn(room, at);
    expect(room.threat ?? null).toBeNull();
    expect(room.state.phase).toBe("handOver");
  });

  it("gives the perk’s moves to the phone alone, and draws again when it is asked to", () => {
    const room = empty(3, T0);
    sit(room, "Kris", T0);
    startRun(room, 3, T0);
    begin(room, T0);
    room.state.charm = { id: "redraw", used: false, trading: null, thrown: null };
    const before = room.state.drawnTileId;
    expect(phoneView(room, T0).charmMoves).toEqual({ trades: [], redraw: true });
    expect(tableView(room, T0).charmMoves).toBeNull();
    play(room, { type: "redraw" }, T0);
    expect(room.state.drawnTileId).not.toBe(before);
    expect(JSON.stringify(tableView(room, T0))).not.toContain(`"${room.state.drawnTileId}"`);
    expect(() => play(room, { type: "redraw" }, T0)).toThrow(/cannot draw again/);
    expect(() => play(room, { type: "trade", seat: 1, index: 0 }, T0)).toThrow(/cannot be swapped/);
  });
});
