import { describe, expect, it } from "vitest";
import { dealt } from "../../components/__tests__/fixtures";
import { openingLines, roundRemark } from "../banter";
import { SIGNS } from "../opponents";
import { type RoomView, viewFor } from "../room";
import { ROUNDS_TO_WIN, type RoundRecord } from "../run";
import { STORIES, STORY_IDS, STORY_ROUNDS, chapterOf, pathOf, storyOf, tableOf } from "../story";

const WAYS = [[true, true], [true, false], [false, true], [false, false]] as const;
const PATHS = STORY_IDS.flatMap((id) => WAYS.map(([a, b]) => ({ name: `${id} ${a} ${b}`, scenes: pathOf(id, a, b) })));
const RANK = { none: 0, furnace: 1, neon: 2, demon: 3 };

/** A round as badly, or as well, as any story asks. */
const played = (round: number, well: boolean): RoundRecord => ({
  round, cleared: true, objectives: [], hands: 5, wins: well ? 3 : 1, bestFaan: well ? 5 : 1, chips: well ? 130 : 80,
  selfDrawn: well ? 1 : 0, eastWins: well ? 2 : 0, thrown: well ? 0 : 2,
});
const rounds = (...well: boolean[]) => well.map((w, i) => played(i + 1, w));
const seedOf = (id: string) => Array.from({ length: 200 }, (_, s) => s).find((s) => storyOf(s) === id)!;

describe("every way through a story", () => {
  it("is as long as a winning run, with something said in each round and an ending of its own", () => {
    expect(ROUNDS_TO_WIN).toBe(STORY_ROUNDS);
    for (const { name, scenes } of PATHS) {
      expect(scenes, name).toHaveLength(STORY_ROUNDS);
      for (const [i, scene] of scenes.entries()) {
        expect(scene.lines.length, name).toBeGreaterThanOrEqual(3);
        expect(Boolean(scene.epilogue), name).toBe(i === STORY_ROUNDS - 1);
      }
    }
    expect(new Set(PATHS.map((p) => p.scenes[STORY_ROUNDS - 1].epilogue!.text)).size).toBe(PATHS.length);
  });

  it("gives lines only to the three at the table, two of them at least", () => {
    for (const { name, scenes } of PATHS)
      for (const scene of scenes) {
        const seated = scene.table.map((r) => r.sign);
        for (const sign of seated) expect(SIGNS).toContain(sign);
        expect(new Set(seated).size, name).toBe(3);
        for (const { sign } of [...scene.lines, ...(scene.epilogue ? [scene.epilogue] : [])]) expect(seated, name).toContain(sign);
        expect(new Set(scene.lines.map((l) => l.sign)).size, name).toBeGreaterThanOrEqual(2);
      }
  });

  it("never sits the same three down twice", () => {
    for (const { name, scenes } of PATHS) {
      expect(new Set(scenes.map((s) => s.table.map((r) => r.sign).sort().join())).size, name).toBe(STORY_ROUNDS);
    }
  });

  it("opens plain, upgrades people and never undoes it, and ends on a demon who never had one", () => {
    for (const { name, scenes } of PATHS) {
      expect(scenes[0].table.every((r) => !r.form), name).toBe(true);
      const reached = new Map<string, number>();
      for (const [i, scene] of scenes.entries())
        for (const { sign, form } of scene.table) {
          const rank = RANK[form ?? "none"];
          expect(form === "demon", `${name} round ${i + 1}`).toBe(i === STORY_ROUNDS - 1 && sign === scene.table[2].sign);
          if (form === "demon") expect(reached.get(sign) ?? 0, name).toBe(0);
          else expect(rank, `${name} round ${i + 1} ${sign}`).toBeGreaterThanOrEqual(reached.get(sign) ?? 0);
          // The second upgrade is not seen before round 5.
          if (form === "neon") expect(i, name).toBeGreaterThanOrEqual(4);
          reached.set(sign, rank);
        }
    }
  });

  it("keeps its lines short, and does not hurry the player", () => {
    for (const { scenes } of PATHS)
      for (const { text } of scenes.flatMap((s) => [...s.lines, ...(s.epilogue ? [s.epilogue] : [])])) {
        expect(text.length, text).toBeLessThanOrEqual(90);
        expect(text).not.toMatch(/hurry|faster|your turn|any day|take your time/i);
      }
  });
});

describe("where a run is in its story", () => {
  it("is the same for the same run, and every story gets told", () => {
    expect(new Set(Array.from({ length: 60 }, (_, s) => storyOf(s)))).toEqual(new Set(STORY_IDS));
    expect(storyOf(9)).toBe(storyOf(9));
  });

  it("turns on how rounds 3 and 7 were played, and on nothing else", () => {
    for (const id of STORY_IDS) {
      const seed = seedOf(id);
      const table = (round: number, ...well: boolean[]) => tableOf({ seed, round, rounds: rounds(...well) });
      const run = (first: boolean, second: boolean) => rounds(!first, !first, first, !second, !second, !second, second);
      const ended = (first: boolean, second: boolean) => tableOf({ seed, round: 8, rounds: run(first, second) });
      expect(table(4, false, false, true)).toEqual(STORIES[id].yes.scenes[0].table);
      expect(table(4, true, true, false)).toEqual(STORIES[id].no.scenes[0].table);
      expect(ended(true, true)).toEqual(STORIES[id].yes.yes.table);
      expect(ended(true, false)).toEqual(STORIES[id].yes.no.table);
      expect(ended(false, true)).toEqual(STORIES[id].no.yes.table);
    }
  });

  it("does not let on which way it will go", () => {
    expect(chapterOf({ seed: 3, round: 3, rounds: rounds(true, true, true) })).toMatchObject({ first: false, second: false });
    expect(chapterOf({ seed: 3, round: 7, rounds: rounds(true, true, true, true, true, true, true) })).toMatchObject({ first: true, second: false });
  });

  it("is over after the last round, when everyone else comes round, with a boss who was never upgraded", () => {
    for (let seed = 1; seed < 100; seed += 1) {
      const run = (round: number) => ({ seed, round, rounds: rounds(true, true, seed % 2 === 0, true, true, true, seed % 3 === 0) });
      expect(chapterOf(run(9))).toBeNull();
      const machines = new Set<string>();
      const bosses = new Set<string>();
      for (let round = 1; round <= 20; round += 1) {
        const table = tableOf(run(round));
        expect(new Set(table.map((r) => r.sign)).size).toBe(3);
        for (const { sign, form } of table) if (form === "demon") bosses.add(sign); else if (form) machines.add(sign);
        if (round > STORY_ROUNDS) expect(table.map((r) => r.form)).toEqual(["neon", "neon", "demon"]);
      }
      expect([...bosses].filter((b) => machines.has(b))).toEqual([]);
      for (const from of [9, 13]) expect(new Set([0, 1, 2, 3].flatMap((i) => tableOf(run(from + i)).map((r) => r.sign))).size).toBe(12);
    }
  });
});

describe("a story at the table", () => {
  const NOW = 1_000_000;

  it("is told the same on both screens, by whoever has the line, in the form they have come to", () => {
    const room = dealt(42, NOW);
    room.run!.round = STORY_ROUNDS;
    room.run!.rounds = rounds(true, true, true, true, true, true, true);
    const [table, phone] = [viewFor(room, "table", NOW), viewFor(room, "player", NOW)];
    const scene = STORIES[storyOf(room.run!.seed)].yes.yes;
    const said = openingLines(table);
    expect(said).toEqual(openingLines(phone));
    expect(said.map(({ sign, text }) => ({ sign, text }))).toEqual(scene.lines);
    for (const r of said) {
      expect(table.players[r.seat].occupant.sign).toBe(r.sign);
      expect(r.form).toBe(scene.table.find((t) => t.sign === r.sign)!.form);
    }
    expect(new Set(said.map((r) => r.key)).size).toBe(said.length);
  });

  it("ends with its last line only if the last round is cleared", () => {
    const room = dealt(42, NOW);
    room.run!.round = STORY_ROUNDS;
    const view = viewFor(room, "table", NOW);
    const over = (status: "cleared" | "lost"): RoomView => ({ ...view, phase: "gameOver", run: { ...view.run!, status } });
    expect(roundRemark(over("cleared"))).toMatchObject({ moment: "story", text: STORIES[storyOf(room.run!.seed)].no.no.epilogue!.text });
    expect(roundRemark(over("lost"))).toMatchObject({ moment: "roundLost" });
  });

  it("gives way to introductions once it is over", () => {
    const room = dealt(42, NOW);
    room.run!.round = STORY_ROUNDS + 1;
    expect(openingLines(viewFor(room, "table", NOW)).map((r) => r.moment)).toEqual(["hello", "hello", "hello"]);
  });
});
