import { describe, expect, it } from "vitest";
import type { LogEntry } from "../engine";
import { countPlays, emptyStats, leaders, publicStats } from "../gameStats";

const play = (id: number, seat: 0 | 1 | 2 | 3, kind: NonNullable<LogEntry["play"]>["kind"]): LogEntry => ({
  id,
  seat,
  text: "",
  play: { kind, tiles: ["m1"], hand: 1 },
});

describe("game stats", () => {
  it("counts each claimed set once, by whoever made it, whoever's turn it was", () => {
    const stats = emptyStats();
    const log = [play(1, 0, "discard"), play(2, 1, "pung"), play(3, 2, "chow"), play(4, 2, "chow"), play(5, 3, "kong")];
    countPlays(stats, log);
    countPlays(stats, log);
    expect(stats.pungs).toEqual([0, 1, 0, 0]);
    expect(stats.chows).toEqual([0, 0, 2, 0]);
    expect(stats.kongs).toEqual([0, 0, 0, 1]);
    // Only what comes after is counted next time.
    countPlays(stats, [...log, play(6, 1, "pung"), { id: 7, seat: null, text: "Hand 2" }]);
    expect(stats.pungs).toEqual([0, 2, 0, 0]);
    expect(stats.logSeen).toBe(7);
  });

  it("keeps its bookkeeping off the wire", () => {
    expect(Object.keys(publicStats(emptyStats()))).toEqual(["pungs", "chows", "kongs", "honors"]);
  });

  it("names everyone level at the top, and nobody when nobody has any", () => {
    expect(leaders([1, 3, 3, 0])).toEqual({ seats: [1, 2], count: 3 });
    expect(leaders([0, 0, 0, 0])).toEqual({ seats: [], count: 0 });
  });
});
