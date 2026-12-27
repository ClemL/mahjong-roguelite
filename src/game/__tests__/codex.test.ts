import { describe, expect, it } from "vitest";
import { CAST_NOTES, CHARACTER_NOTES, EXAMPLE_HAND, FORM_NOTES, OBJECTIVE_NOTES, RUN_NOTES, SET_NOTES, upgradeShelves } from "../codex";
import { OBJECTIVE_KINDS } from "../objectives";
import { OPPONENTS, SIGNS } from "../opponents";
import { NO_PERKS } from "../perks";
import { STORIES, STORY_IDS, STORY_ROUNDS, pathOf } from "../story";
import { UPGRADES, UPGRADE_IDS } from "../upgrades";
import { completesHand } from "../winning";

describe("the codex", () => {
  it("has every upgrade once, at this player's price and odds", () => {
    const shelves = upgradeShelves(NO_PERKS);
    expect(shelves.flatMap((s) => s.upgrades.map((u) => u.id)).sort()).toEqual([...UPGRADE_IDS].sort());
    expect(shelves.reduce((n, s) => n + s.odds, 0)).toBe(100);
    const cheaper = upgradeShelves({ luck: 4, discount: 10 });
    expect(cheaper[0].upgrades[0].price).toBe(Math.round(UPGRADES[cheaper[0].upgrades[0].id].price * 0.9));
    expect(cheaper[2].odds).toBeGreaterThan(shelves[2].odds);
  });

  it("has every kind of objective, and somebody to read about for every sign", () => {
    expect(OBJECTIVE_NOTES.map((o) => o.kind)).toEqual([...OBJECTIVE_KINDS]);
    for (const { first, last, about } of OBJECTIVE_NOTES) {
      expect(first).not.toBe(last);
      expect(about).toMatch(/\.$/);
    }
    for (const sign of SIGNS) expect(CHARACTER_NOTES[sign], OPPONENTS[sign].name).toMatch(/^[A-Z].*\.$/);
  });

  it("tells the length of a run and when the upgrades come as the stories have them", () => {
    expect(RUN_NOTES[0].body).toContain(STORY_ROUNDS === 8 ? "eight rounds" : `${STORY_ROUNDS} rounds`);
    const from = (form: string) =>
      Math.min(...STORY_IDS.flatMap((id) => [true, false].flatMap((a) => pathOf(id, a, true).flatMap((s, i) => (s.table.some((r) => r.form === form) ? [i + 1] : [])))));
    expect(FORM_NOTES.furnace).toContain(`from round ${from("furnace")}.`);
    expect(FORM_NOTES.neon).toContain(`from round ${from("neon")}.`);
    expect(FORM_NOTES.demon).toContain(`round ${from("demon")}.`);
  });

  it("gives away nobody's fate", () => {
    const told = [...Object.values(CHARACTER_NOTES), ...Object.values(FORM_NOTES), ...CAST_NOTES.map((n) => n.body)].join(" ");
    expect(told).not.toMatch(/boss (is|will)/i);
    for (const id of STORY_IDS) expect(told).not.toContain(STORIES[id].title);
    for (const note of Object.values(FORM_NOTES)) for (const sign of SIGNS) expect(note).not.toContain(OPPONENTS[sign].name);
  });

  it("shows real sets, and a hand that wins", () => {
    expect(SET_NOTES.map((s) => s.tiles.length)).toEqual([3, 3, 4, 2]);
    expect(EXAMPLE_HAND).toHaveLength(14);
    expect(completesHand(EXAMPLE_HAND.slice(0, 13), [], EXAMPLE_HAND[13])).toBe(true);
  });
});
