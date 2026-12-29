import { describe, expect, it } from "vitest";
import { type GameState, type HandRecord, type LogEntry, createGame } from "../engine";
import { countPlays, emptyStats } from "../gameStats";
import {
  OBJECTIVE_KINDS,
  OPENING_OBJECTIVES,
  type Objective,
  type ObjectiveKind,
  STEPS,
  drawObjectives,
  measure,
  objectiveShort,
  objectiveTitle,
  raised,
  winsOf,
} from "../objectives";
import type { Seat } from "../tiles";
import type { UpgradeId } from "../upgrades";

function hand(winner: Seat, change: Partial<HandRecord> = {}): HandRecord {
  return {
    handNumber: 1,
    roundWind: "we",
    dealer: 0,
    type: "win",
    winner,
    from: ((winner + 1) % 4) as Seat,
    faan: 1,
    value: 8,
    payments: [0, 0, 0, 0],
    scores: [0, 0, 0, 0],
    ...change,
  };
}

function round(history: HandRecord[] = [], scores = [0, 0, 0, 0]): GameState {
  return { ...createGame({ seed: 5 }), history, scores };
}

const at = (kind: ObjectiveKind, target: number, state: GameState, over = false, stats = emptyStats()) =>
  measure({ kind, target }, 0, state, stats, over);

/** The objectives of a run's first rounds, each drawn from the last. */
function ladder(seed: number, rounds: number): Objective[][] {
  const all = [drawObjectives(seed, 1)];
  for (let round = 2; round <= rounds; round += 1) all.push(drawObjectives(seed, round, all[all.length - 1]));
  return all;
}


describe("drawing a round's objectives", () => {
  it("opens on three, then raises two or adds one and raises another, for as long as a story lasts", () => {
    const seen = { two: 0, added: 0 };
    for (let seed = 1; seed <= 400; seed += 1) {
      const rounds = ladder(seed, 8);
      expect(rounds[0]).toHaveLength(OPENING_OBJECTIVES);
      expect(rounds[0].some((o) => o.change)).toBe(false);
      for (let i = 1; i < rounds.length; i += 1) {
        const [last, now] = [rounds[i - 1], rounds[i]];
        const before = new Map(last.map((o) => [o.kind, o.target]));
        const added = now.filter((o) => !before.has(o.kind));
        const up = now.filter((o) => before.has(o.kind) && o.target !== before.get(o.kind));
        expect(new Set(now.map((o) => o.kind)).size).toBe(now.length);
        // Nothing is dropped, and nothing gets easier.
        expect(now).toHaveLength(last.length + added.length);
        for (const o of up) expect(o.target).toBeGreaterThan(before.get(o.kind)!);
        expect([added.length, up.length], `seed ${seed} round ${i + 1}`).toEqual(added.length ? [1, 1] : [0, 2]);
        expect(now.filter((o) => o.change === "new")).toEqual(added);
        expect(now.filter((o) => o.change === "up")).toEqual(up);
        seen[added.length ? "added" : "two"] += 1;
      }
    }
    expect(seen.two).toBeGreaterThan(500);
    expect(seen.added).toBeGreaterThan(500);
  });

  it("goes on past the story until there is nothing left to ask for", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const last = ladder(seed, 30)[29];
      expect(last.map((o) => o.kind)).toEqual([...OBJECTIVE_KINDS]);
      for (const o of last) expect(raised(o, 99)).toBeNull();
      expect(last.some((o) => o.change)).toBe(false);
    }
  });

  it("asks the same of the same run, and other things of another", () => {
    expect(ladder(7, 8)).toEqual(ladder(7, 8));
    expect(new Set(Array.from({ length: 40 }, (_, seed) => JSON.stringify(ladder(seed, 1)))).size).toBeGreaterThan(5);
  });

  it("carries on from a run dealt before objectives carried over", () => {
    const next = drawObjectives(3, 3, [{ kind: "chips", target: 108 }]);
    expect(next).toHaveLength(2);
    expect(next.find((o) => o.kind === "chips")!.target).toBe(112);
  });

  it("asks for at most one of the two that come down to luck before the story is over", () => {
    for (let seed = 1; seed <= 300; seed += 1)
      for (const round of ladder(seed, 8)) {
        expect(round.filter((o) => o.kind === "selfDraw" || o.kind === "eastWin").length).toBeLessThan(2);
      }
  });

  it("has every step harder than the last and no sooner, and puts each in words", () => {
    for (const kind of OBJECTIVE_KINDS)
      STEPS[kind].forEach(([target, from], i) => {
        expect(objectiveTitle({ kind, target })).toMatch(/^[A-Z].*[a-z]$/);
        expect(objectiveShort({ kind, target }).length).toBeLessThanOrEqual(30);
        if (i === 0) return;
        expect(target, kind).toBeGreaterThan(STEPS[kind][i - 1][0]);
        expect(from, kind).toBeGreaterThanOrEqual(STEPS[kind][i - 1][1]);
      });
  });
});

describe("measuring an objective", () => {
  it("counts the player's wins, second winners on one discard included, and nobody else's", () => {
    const shared = hand(2, { alsoWon: [{ winner: 0, faan: 4, value: 16 }] });
    expect(winsOf(shared, 0)).toEqual([{ faan: 4, selfDrawn: false }]);
    expect(at("winHands", 2, round([hand(1), shared]))).toMatchObject({ status: "open", progress: "1 of 2" });
    expect(at("winHands", 2, round([hand(0), shared]))).toMatchObject({ status: "met", progress: "2 of 2" });
    expect(at("bigHand", 4, round([shared])).status).toBe("met");
    expect(at("bigHand", 5, round([shared]))).toMatchObject({ status: "open", progress: "best so far 4 faan" });
  });

  it("misses something to reach only once the round runs out", () => {
    expect(at("winHands", 1, round([hand(1)])).status).toBe("open");
    expect(at("winHands", 1, round([hand(1)]), true).status).toBe("failed");
  });

  it("tells a self-drawn win and a win as East from any other", () => {
    expect(at("selfDraw", 1, round([hand(0)])).status).toBe("open");
    expect(at("selfDraw", 1, round([hand(0, { from: null })])).status).toBe("met");
    expect(at("eastWin", 1, round([hand(0, { dealer: 2 })])).status).toBe("open");
    expect(at("eastWin", 1, round([hand(0)])).status).toBe("met");
  });

  it("misses a win as East as soon as the deal has passed on", () => {
    const lost = hand(1);
    const settled = (dealerKeeps: boolean): GameState => ({
      ...round([lost]),
      phase: "handOver",
      result: { type: "win", winner: 1, from: 2, score: null, payments: [0, 0, 0, 0], dealerKeeps },
    });
    expect(at("eastWin", 1, settled(true)).status).toBe("open");
    expect(at("eastWin", 1, settled(false)).status).toBe("failed");
    expect(at("eastWin", 1, { ...round([lost]), dealer: 1 }).status).toBe("failed");
    expect(at("eastWin", 1, { ...round([hand(0), lost]), dealer: 1 }).status).toBe("met");
  });

  it("keeps the chips objective met once they were reached, whatever is lost after", () => {
    const up = hand(0, { scores: [12, -4, -4, -4] });
    const down = hand(1, { scores: [-20, 28, -4, -4] });
    expect(at("chips", 112, round([up])).status).toBe("met");
    expect(at("chips", 112, round([up, down]))).toMatchObject({ status: "met", progress: "reached 112" });
    expect(at("chips", 113, round([up, down]))).toMatchObject({ status: "open", progress: "80 now" });
  });

  it("counts the sets the player claimed, kongs included", () => {
    const stats = emptyStats();
    stats.pungs = [1, 9, 0, 0];
    stats.chows = [1, 0, 0, 0];
    expect(at("claims", 3, round(), false, stats).progress).toBe("2 of 3");
    stats.kongs = [1, 0, 0, 0];
    expect(at("claims", 3, round(), false, stats).status).toBe("met");
  });

  it("counts sets of Winds and Dragons apart from the rest", () => {
    const stats = emptyStats();
    const play = (kind: "pung" | "chow" | "kong", tile: string, id: number, seat: Seat = 0) =>
      ({ id, seat, text: "", play: { kind, tiles: [tile, tile, tile], hand: 1 } }) as LogEntry;
    countPlays(stats, [play("pung", "dr", 1), play("kong", "we", 2), play("pung", "m4", 3), play("pung", "dg", 4, 2)]);
    expect(at("honors", 3, round(), false, stats)).toMatchObject({ status: "open", progress: "2 of 3" });
    // A round begun before they were counted.
    expect(at("honors", 1, round(), false, { ...stats, honors: undefined }).progress).toBe("0 of 1");
  });

  it("counts the hands that did not end on a tile of the player’s, washouts included", () => {
    const thrown = hand(1, { from: 0 });
    const washout = hand(1, { type: "washout", winner: null, from: null });
    expect(at("safeHands", 2, round([thrown, hand(1)]))).toMatchObject({ status: "open", progress: "1 of 2" });
    expect(at("safeHands", 2, round([hand(0), thrown, washout])).status).toBe("met");
  });

  it("can be met by every kind before the round is over", () => {
    const stats = { ...emptyStats(), pungs: [9, 0, 0, 0], chows: [9, 0, 0, 0], honors: [9, 0, 0, 0] };
    const best = hand(0, { from: null, faan: 9, scores: [500, 0, 0, 0] });
    for (const kind of OBJECTIVE_KINDS)
      for (const [target] of STEPS[kind]) expect(at(kind, target, round([best, best, best]), false, stats).status, kind).toBe("met");
  });

  it("learns nothing from hands won outright", () => {
    const given = hand(0, { from: null, faan: 7, scores: [500, 0, 0, 0], outright: true });
    expect(winsOf(given, 0)).toEqual([]);
    for (const kind of ["winHands", "bigHand", "selfDraw", "eastWin", "chips", "safeHands"] as const)
      expect(at(kind, STEPS[kind][0][0], round([given]), true).status, kind).toBe("failed");
  });
});

describe("upgrades that help with objectives", () => {
  const helped = (kind: ObjectiveKind, target: number, state: GameState, owned: UpgradeId[], over = false) =>
    measure({ kind, target }, 0, state, emptyStats(), over, owned);

  it("count a win twice, and say whose doing it was", () => {
    const one = round([hand(0)]);
    expect(at("winHands", 2, one).status).toBe("open");
    expect(helped("winHands", 2, one, ["goodName"])).toMatchObject({ status: "met", by: ["goodName"] });
    // Nothing to double, and nothing to say.
    expect(helped("winHands", 2, round(), ["goodName"]).by ?? []).toEqual([]);
    // Another's win is not theirs to count.
    expect(helped("winHands", 1, round([hand(1)]), ["goodName"]).status).toBe("open");
  });

  it("let any win stand for one drawn or one as East, even once the deal has passed", () => {
    const passed = round([hand(0, { dealer: 2, from: 1 })]);
    for (const kind of ["selfDraw", "eastWin"] as const) {
      expect(at(kind, 1, passed, true).status, kind).toBe("failed");
      expect(helped(kind, 1, passed, ["goodName"], true).status, kind).toBe("met");
    }
  });

  it("add chips to the count and not to the purse", () => {
    const ahead = round([hand(0), hand(0, { scores: [5, -5, 0, 0] })]);
    const plain = at("chips", 125, ahead);
    const counted = helped("chips", 125, ahead, ["abacus"]);
    expect(plain.status).toBe("open");
    expect(counted).toMatchObject({ status: "met", by: ["abacus"] });
    expect(counted.progress).toContain("20");
  });

  it("leave every other objective alone", () => {
    const one = round([hand(0)]);
    for (const kind of OBJECTIVE_KINDS.filter((k) => k !== "chips"))
      expect(helped(kind, 3, one, ["abacus", "redDragon"])).toEqual(at(kind, 3, one));
  });
});
