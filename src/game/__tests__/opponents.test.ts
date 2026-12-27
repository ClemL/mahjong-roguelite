import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chatter, handRemark, meeting, roundRemark } from "../banter";
import { FORMS, MOMENTS, OPPONENTS, SIGNS } from "../opponents";
import { type RoomView, viewFor } from "../room";
import { tableOf } from "../story";
import { dealt, playOut, playRound } from "../../components/__tests__/fixtures";

const both = (room: ReturnType<typeof dealt>, now: number) =>
  [viewFor(room, "table", now), viewFor(room, "player", now)] as const;

describe("the opponents", () => {
  it("have a picture and a sprite for everything they can become", () => {
    for (const form of FORMS)
      for (const sign of SIGNS)
        for (const file of [`${form}/${sign}.webp`, `pixel/${form}/${sign}.png`]) expect(existsSync(`public/opponents/${file}`), file).toBe(true);
  });

  it("each have something of their own to say at every moment, short enough for a toast, and never to hurry", () => {
    const said = SIGNS.flatMap((sign) => MOMENTS.flatMap((m) => OPPONENTS[sign].lines[m]));
    for (const sign of SIGNS) for (const m of MOMENTS) expect(OPPONENTS[sign].lines[m].length, `${sign} ${m}`).toBeGreaterThan(0);
    expect(new Set(said).size).toBe(said.length);
    for (const line of said) {
      expect(line.length, line).toBeLessThanOrEqual(90);
      expect(line, line).not.toMatch(/hurry|faster|slow(ly)? (play|turn)|waiting (on|for) you|your turn|any day|take your time/i);
    }
    expect(new Set(SIGNS.map((s) => OPPONENTS[s].name)).size).toBe(12);
  });
});

describe("table talk", () => {
  it("opens a round until somebody plays", () => {
    const now = 1_000_000;
    const room = dealt(42, now);
    const [table] = both(room, now);
    expect(meeting(table)).toBe(true);
    const seated = tableOf(room.run!).map((r) => OPPONENTS[r.sign].name);
    expect(table.players.slice(1).map((p) => p.occupant.name)).toEqual(seated);
    playOut(room, now);
    expect(meeting(viewFor(room, "table", now))).toBe(false);
  });

  it("is the same on the tablet and the phone, whatever each of them missed", () => {
    let spoke = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      const now = 1_000_000;
      const room = dealt(seed, now);
      const start = both(room, now);
      const end = playOut(room, now);
      const [table, phone] = both(room, end);
      const newest = chatter(start[0], table);
      if (newest) spoke += 1;
      // The phone keeps fewer lines of the log, so it may only fall silent, never say something else.
      const heard = chatter(start[1], phone);
      if (heard) expect(heard).toEqual(newest);
      expect(handRemark(phone)).toEqual(handRemark(table));
      expect(handRemark(table)?.text).toBeTruthy();
    }
    expect(spoke).toBeGreaterThan(8);
  });

  it("has the right one speak about how a hand ended", () => {
    const room = dealt(42, 1_000_000);
    const view = viewFor(room, "table", playOut(room, 1_000_000));
    const ended = (winner: 0 | 2 | null, from: 0 | 1 | 2 | null): RoomView => ({
      ...view,
      phase: "handOver",
      result: { ...view.result!, type: winner === null ? "washout" : "win", winner, from },
    });
    expect(handRemark(ended(2, 0))).toMatchObject({ seat: 2, moment: "winOffPlayer" });
    expect(handRemark(ended(2, 1))).toMatchObject({ seat: 2, moment: "win" });
    expect(handRemark(ended(2, null))).toMatchObject({ seat: 2, moment: "win" });
    expect(handRemark(ended(0, 1))).toMatchObject({ seat: 1, moment: "playerWinOffMe" });
    expect(handRemark(ended(0, null))).toMatchObject({ moment: "playerWin" });
    expect(handRemark(ended(null, null))).toMatchObject({ moment: "washout" });
  });

  it("gives the best placed opponent the last word on a round, and none on a run given up", () => {
    const room = dealt(42, 1_000_000);
    const view = viewFor(room, "table", playRound(room, 1_000_000));
    const over = (status: "cleared" | "lost" | "abandoned"): RoomView => ({ ...view, scores: [9, -5, 1, -5], run: { ...view.run!, status } });
    expect(roundRemark(over("cleared"))).toMatchObject({ seat: 2, moment: "roundCleared" });
    expect(roundRemark(over("lost"))).toMatchObject({ seat: 2, moment: "roundLost" });
    expect(roundRemark(over("abandoned"))).toBeNull();
  });
});
