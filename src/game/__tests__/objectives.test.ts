import { describe, expect, it } from "vitest";
import { type GameState, type HandRecord, createGame } from "../engine";
import { emptyStats } from "../gameStats";
import {
  OBJECTIVE_KINDS,
  type ObjectiveKind,
  TARGETS,
  drawObjectives,
  measure,
  objectiveCount,
  objectiveTitle,
  targetFor,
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

describe("drawing a round's objectives", () => {
  it("asks for one more each round, never two of a kind, until there are no more kinds", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      for (let round = 1; round <= 10; round += 1) {
        const drawn = drawObjectives(seed, round);
        expect(drawn).toHaveLength(Math.min(round, OBJECTIVE_KINDS.length));
        expect(drawn).toHaveLength(objectiveCount(round));
        expect(new Set(drawn.map((o) => o.kind)).size).toBe(drawn.length);
        for (const o of drawn) expect(o.target).toBe(targetFor(o.kind, round));
      }
    }
  });

  it("asks the same of the same run, and other things of another", () => {
    expect(drawObjectives(7, 3)).toEqual(drawObjectives(7, 3));
    const asked = new Set(Array.from({ length: 40 }, (_, seed) => JSON.stringify(drawObjectives(seed, 3))));
    expect(asked.size).toBeGreaterThan(5);
  });

  it("asks for at most one of the two that come down to luck before round 5", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      for (let round = 1; round < 5; round += 1) {
        const kinds = drawObjectives(seed, round).map((o) => o.kind);
        expect(kinds.includes("selfDraw") && kinds.includes("eastWin")).toBe(false);
      }
    }
  });

  it("never asks for less in a later round", () => {
    const easierWhenHigher = new Set<ObjectiveKind>(["safeHands", "place"]);
    for (const kind of OBJECTIVE_KINDS) {
      const targets = TARGETS[kind].filter((t): t is number => t !== null);
      const sorted = [...targets].sort((a, b) => (easierWhenHigher.has(kind) ? b - a : a - b));
      expect(targets, kind).toEqual(sorted);
    }
  });

  it("puts every objective it can ask for in words", () => {
    for (const kind of OBJECTIVE_KINDS) {
      for (const target of TARGETS[kind]) {
        if (target !== null) expect(objectiveTitle({ kind, target })).toMatch(/^[A-Z].*[a-z]$/);
      }
    }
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
