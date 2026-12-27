import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chatter, greetings, handRemark, meeting, roundRemark } from "../banter";
import { FORMS, MOMENTS, OPPONENTS, SIGNS, drawOpponents } from "../opponents";
import { type RoomView, viewFor } from "../room";
import { dealt, playOut, playRound } from "../../components/__tests__/fixtures";

const both = (room: ReturnType<typeof dealt>, now: number) =>
  [viewFor(room, "table", now), viewFor(room, "player", now)] as const;

describe("the opponents", () => {
  it("are all met once in a winning run, three to a round, before any comes back", () => {
    for (let seed = 1; seed < 200; seed += 1) {
      const signs = (round: number) => drawOpponents(seed, round).map((r) => r.sign);
      const met = [1, 2, 3, 4].flatMap(signs);
      expect([...met].sort()).toEqual([...SIGNS].sort());
      expect(new Set([5, 6, 7, 8].flatMap(signs)).size).toBe(12);
      expect(drawOpponents(seed, 2)).toEqual(drawOpponents(seed, 2));
    }
    // The first table is not always the same three.
    expect(new Set(Array.from({ length: 50 }, (_, s) => drawOpponents(s, 1).map((r) => r.sign).join())).size).toBeGreaterThan(40);
  });

  it("are upgraded round by round, with a boss last who was never given any machinery", () => {
    for (let seed = 1; seed < 200; seed += 1) {
      const forms = (round: number) => drawOpponents(seed, round).map((r) => r.form);
      expect(forms(1)).toEqual([undefined, undefined, undefined]);
      expect(forms(2)).toEqual(["furnace", "furnace", "furnace"]);
      expect(forms(3)).toEqual(["neon", "neon", "neon"]);
      const machines = new Set<string>();
      for (let round = 1; round <= 16; round += 1) {
        if (round >= 4) expect(forms(round)).toEqual(["neon", "neon", "demon"]);
        for (const { sign, form } of drawOpponents(seed, round)) if (form && form !== "demon") machines.add(sign);
      }
      for (let round = 4; round <= 16; round += 1) expect(machines.has(drawOpponents(seed, round)[2].sign)).toBe(false);
    }
  });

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
  it("carries what a speaker has become to both screens", () => {
    const room = dealt(42, 1_000_000);
    room.run!.round = 4;
    for (const view of both(room, 1_000_000)) expect(greetings(view).map((r) => r.form)).toEqual(["neon", "neon", "demon"]);
  });

  it("introduces the three at the table until somebody plays", () => {
    const now = 1_000_000;
    const room = dealt(42, now);
    const [table] = both(room, now);
    expect(meeting(table)).toBe(true);
    expect(greetings(table).map((r) => r.sign)).toEqual(drawOpponents(42, 1).map((r) => r.sign));
    expect(table.players.slice(1).map((p) => p.occupant.name)).toEqual(drawOpponents(42, 1).map((r) => OPPONENTS[r.sign].name));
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
