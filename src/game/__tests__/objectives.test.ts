import { describe, expect, it } from "vitest";
import { type GameState, type HandRecord, createGame } from "../engine";
import { emptyStats } from "../gameStats";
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

const FEWER = new Set<ObjectiveKind>(["safeHands", "place"]);
const harder = (kind: ObjectiveKind, from: number, to: number) => (FEWER.has(kind) ? to < from : to > from);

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
        for (const o of up) expect(harder(o.kind, before.get(o.kind)!, o.target)).toBe(true);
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
    const next = drawObjectives(3, 3, [{ kind: "chips", target: 80 }]);
    expect(next).toHaveLength(2);
    expect(next.find((o) => o.kind === "chips")!.target).toBe(85);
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
        expect(harder(kind, STEPS[kind][i - 1][0], target), kind).toBe(true);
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

  it("settles chips and place only at the end, and says meanwhile whether they are on track", () => {
    const behind = round([], [-15, 20, 0, -5]);
    expect(at("chips", 90, behind)).toMatchObject({ status: "open", onTrack: false, progress: "85 now" });
    expect(at("chips", 90, behind, true)).toMatchObject({ status: "failed", onTrack: null });
    expect(at("chips", 85, behind, true).status).toBe("met");
    expect(at("place", 3, behind)).toMatchObject({ status: "open", onTrack: false, progress: "4th now" });
    expect(at("place", 3, round([], [0, 20, 0, -20]), true)).toMatchObject({ status: "met", progress: "2nd now" });
  });

  it("counts the sets the player claimed, kongs included", () => {
    const stats = emptyStats();
    stats.pungs = [1, 9, 0, 0];
    stats.chows = [1, 0, 0, 0];
    expect(at("claims", 3, round(), false, stats).progress).toBe("2 of 3");
    stats.kongs = [1, 0, 0, 0];
    expect(at("claims", 3, round(), false, stats).status).toBe("met");
  });

  it("fails too many winning tiles at once, since nothing takes one back", () => {
    const thrown = hand(1, { from: 0 });
    expect(at("safeHands", 1, round([thrown]))).toMatchObject({ status: "open", onTrack: true });
    expect(at("safeHands", 1, round([thrown]), true).status).toBe("met");
    expect(at("safeHands", 1, round([thrown, thrown])).status).toBe("failed");
  });
});
