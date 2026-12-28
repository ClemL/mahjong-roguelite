import { describe, expect, it } from "vitest";
import { dealt, playRound } from "../../components/__tests__/fixtures";
import { SIGNS, type Sign } from "../opponents";
import { EXCHANGES, FRESH, drawTalk, openingTalk, parlorAt, rebuiltBy } from "../parlor";
import { advance, viewFor } from "../room";
import type { RoundRecord } from "../run";
import { tableOf } from "../story";

const LINES = EXCHANGES.flatMap((e) => e.lines);
const record = (round: number, well: boolean): RoundRecord => ({
  round, cleared: true, objectives: [], hands: 5, wins: well ? 3 : 1, bestFaan: 2, chips: well ? 130 : 80,
  selfDrawn: well ? 1 : 0, eastWins: well ? 1 : 0, thrown: well ? 0 : 2,
});
const after = (seed: number, round: number) => ({
  seed, round, rounds: Array.from({ length: round }, (_, i) => record(i + 1, (seed >> i % 3) % 2 === 0)),
});

describe("what is said around the parlor", () => {
  it("is short, never repeats itself, never hurries the player and never tells them what to buy", () => {
    expect(new Set(LINES.map((l) => l.text)).size).toBe(LINES.length);
    for (const { text, sign } of LINES) {
      expect(SIGNS, text).toContain(sign);
      expect(text.length, text).toBeGreaterThan(0);
      expect(text.length, text).toBeLessThanOrEqual(90);
      expect(text).not.toMatch(/hurry|your turn|any day|take your time|upgrade|you should buy/i);
    }
  });

  it("is always between two at least, and everybody has plenty to say", () => {
    for (const { lines, rebuilt = [], plain = [] } of EXCHANGES) {
      const speakers = new Set(lines.map((l) => l.sign));
      expect(speakers.size, lines[0].text).toBeGreaterThanOrEqual(2);
      for (const s of [...rebuilt, ...plain]) expect(speakers, lines[0].text).toContain(s);
    }
    for (const sign of SIGNS) expect(EXCHANGES.filter((e) => e.lines.some((l) => l.sign === sign)).length, sign).toBeGreaterThanOrEqual(6);
  });
});

describe("the talk at a shop", () => {
  it("opens on exchanges no earlier shop of the run has had, all eight times", () => {
    for (let seed = 1; seed <= 150; seed += 1) {
      const heard = new Set<number>();
      for (let round = 1; round <= 8; round += 1) {
        const talk = drawTalk(after(seed, round));
        expect(new Set(talk).size).toBe(talk.length);
        const fresh = talk.slice(0, FRESH);
        for (const i of fresh) {
          expect(heard.has(i), `seed ${seed} round ${round}`).toBe(false);
          heard.add(i);
        }
        expect(fresh.filter((i) => EXCHANGES[i].rebuilt).length).toBeLessThanOrEqual(2);
      }
    }
  });

  it("before round 1 is of nobody's machinery, and nothing the first shops will open on", () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const fresh = openingTalk({ seed }).slice(0, FRESH);
      expect(fresh.some((i) => EXCHANGES[i].rebuilt)).toBe(false);
      for (const round of [1, 2]) expect(drawTalk(after(seed, round)).slice(0, FRESH).some((i) => fresh.includes(i))).toBe(false);
    }
  });

  it("speaks of somebody's machinery only once they have it, and shows them as they have become", () => {
    let machines = 0;
    for (let seed = 1; seed <= 150; seed += 1)
      for (const round of [1, 2, 4, 6, 8, 11]) {
        const run = after(seed, round);
        const forms = rebuiltBy(run);
        const seen = new Map<Sign, string>();
        for (let r = 1; r <= round; r += 1) for (const { sign, form } of tableOf({ ...run, round: r })) if (form && form !== "demon") seen.set(sign, form);
        expect(new Map(Object.entries(forms))).toEqual(seen);
        for (const i of drawTalk(run)) {
          for (const s of EXCHANGES[i].rebuilt ?? []) expect(forms[s]).toBeTruthy();
          for (const s of EXCHANGES[i].plain ?? []) expect(forms[s]).toBeUndefined();
          if (EXCHANGES[i].rebuilt) machines += 1;
        }
      }
    expect(machines).toBeGreaterThan(100);
  });

  it("goes a line at a time for as long as the shop is open, and starts over when it runs out", () => {
    const parlor = { talk: [0, 41], rebuilt: { tiger: "furnace" as const } };
    const script = [...EXCHANGES[0].lines, ...EXCHANGES[41].lines];
    let at = 0;
    const heard: string[] = [];
    for (let i = 0; i < script.length * 2; i += 1) {
      const { said, next } = parlorAt(parlor, at, 3);
      expect(said).toHaveLength(Math.min(3, i + 1));
      heard.push(said[said.length - 1].text);
      // Nothing new until it says so, and long enough to read what there is.
      expect(parlorAt(parlor, at + next - 1, 3).said).toEqual(said);
      expect(next).toBeGreaterThan(1500);
      expect(new Set(said.map((s) => s.key)).size).toBe(said.length);
      for (const s of said) expect(s.form).toBe(s.sign === "tiger" ? "furnace" : undefined);
      at += next;
    }
    expect(heard).toEqual([...script, ...script].map((l) => l.text));
    expect(parlorAt({ talk: [], rebuilt: {} }, 0, 3)).toEqual({ said: [], next: Infinity });
  });

  it("is told to both screens alike while the shop is open, with how long it has been, and to neither after", () => {
    const room = dealt(1, 1_000_000);
    room.run!.objectives = [{ kind: "claims", target: 0 }];
    expect(viewFor(room, "table", 1_000_000).run!.parlor).toBeNull();
    const at = playRound(room, 1_000_000);
    const parlor = viewFor(room, "table", at + 30_000).run!.parlor!;
    expect(parlor.openFor).toBe(30_000);
    expect(viewFor(room, "player", at + 30_000).run!.parlor).toEqual(parlor);
    advance(room, at + 40_000);
    expect(viewFor(room, "table", at + 40_000).run!.parlor).toBeNull();
  });
});
