// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CHARMS, CHARM_IDS, type CharmId } from "@/game/charms";
import type { PlayNote } from "@/game/engine";
import type { RoomView } from "@/game/room";
import type { Seat } from "@/game/tiles";
import { UPGRADE_IDS } from "@/game/upgrades";
import { Emblem, LineEmblem, paysAt } from "../Emblem";
import { Shop } from "../Shop";
import { EFFECT_MS, EffectBadges, useEffects } from "../SpecialEffects";
import { effectsBetween } from "../effects";
import { soundsBetween } from "../soundsBetween";
import { dealt, tableView } from "./fixtures";

const T0 = 1_000_000;
const nameOf = (seat: Seat) => ["You", "South", "West", "North"][seat];

const view = (charm: CharmId | null = null, change: Partial<RoomView> = {}): RoomView => {
  const base = tableView(dealt(3, T0), T0);
  return { ...base, ...change, run: { ...base.run!, charm } };
};
/** The same table once somebody has done this. */
const then = (before: RoomView, seat: Seat, play: Omit<PlayNote, "hand">): RoomView => ({
  ...before,
  log: [...before.log, { id: before.log.at(-1)!.id + 1, seat, text: "", play: { ...play, hand: before.handNumber } }],
});
const seen = (before: RoomView, after: RoomView) => effectsBetween(before, after, nameOf).map((e) => e.emblem);

describe("what just happened, for the screen to show", () => {
  it("is nothing when nothing did, or when the screen has another run", () => {
    const before = view("reach");
    expect(effectsBetween(before, { ...before }, nameOf)).toEqual([]);
    const other = then(before, 1, { kind: "out", tiles: [] });
    expect(seen({ ...before, run: { ...before.run!, id: "another" } }, other)).toEqual([]);
    expect(seen(before, then(before, 1, { kind: "discard", tiles: ["m1"] }))).toEqual([]);
  });

  it("sends the tile a gem turned away to the wall, and names what replaces it only where it lies in a pond", () => {
    const before = view();
    const [thrown] = effectsBetween(before, then(before, 0, { kind: "swap", tiles: ["p5", "m1"], from: 0, denied: 2 }), nameOf);
    expect(thrown).toMatchObject({ emblem: "gem", detail: expect.stringMatching(/^West does not win on 5 /) });
    expect(thrown.flights).toEqual([{ from: 0, to: "wall", tiles: ["p5"] }, { from: "wall", to: 0, tiles: ["m1"] }]);
    const [drawn] = effectsBetween(before, then(before, 0, { kind: "swap", tiles: ["p5"], denied: 2 }), nameOf);
    expect(drawn.flights).toEqual([{ from: 2, to: "wall", tiles: ["p5"] }, { from: "wall", to: 2, tiles: ["back"] }]);
  });

  it("shows each perk at the table for the run that has it, and for no other", () => {
    const flowers = { kind: "flower", tiles: ["f1"] } as const;
    const cases: [CharmId, (v: RoomView) => RoomView][] = [
      ["trade", (v) => then(v, 0, { kind: "trade", tiles: ["dr", "dr", "dr"], given: ["m1", "m2", "m3"], from: 2 })],
      ["thief", (v) => then(v, 0, { ...flowers, tiles: ["f1"], from: 3 })],
      ["bouquet", (v) => then(v, 0, { ...flowers, tiles: ["f1"] })],
      ["redraw", (v) => then(v, 0, { kind: "redraw", tiles: [] })],
      ["reach", (v) => then(v, 0, { kind: "chow", tiles: ["m1", "m2", "m3"], from: 2 })],
      ["whisker", (v) => ({ ...v, handNumber: v.handNumber + 1 })],
      ["spoils", (v) => ({ ...v, handNumber: v.handNumber + 1, dealer: 1, run: { ...v.run!, gems: v.run!.gems + 2 } })],
      ["jewel", (v) => ({ ...v, dealer: 1, run: { ...v.run!, round: 2, gems: v.run!.gems + 3 } })],
      ["umbrella", (v) => ({ ...v, phase: "handOver", result: { type: "win", winner: 1, from: null, score: null, payments: [-4, 20, -8, -8], dealerKeeps: false } })],
    ];
    for (const [id, step] of cases) {
      expect(seen(view(id), step(view(id))), id).toEqual([id]);
      expect(seen(view("haggler"), step(view("haggler"))), id).toEqual([]);
      // Heard as well as seen, once whatever play itself sounds like is over.
      const heard = soundsBetween(view(id), step(view(id)));
      expect(heard.at(-1)!.name, id).toBe(id === "jewel" || id === "spoils" ? "gems" : id);
      if (heard.length > 1) expect(heard.at(-1)!.at, id).toBeGreaterThan(0);
    }
    // From the player before you anybody may chow.
    expect(seen(view("reach"), then(view("reach"), 0, { kind: "chow", tiles: ["m1", "m2", "m3"], from: 3 }))).toEqual([]);
    // The rest show in the shop: between them every perk is shown somewhere.
    const inShop: CharmId[] = ["envelope", "haggler", "eye", "cutter"];
    expect([...cases.map(([id]) => id), ...inShop].sort()).toEqual([...CHARM_IDS].sort());
    for (const charm of inShop) {
      const { container, unmount } = render(<Shop busy={false} onShop={() => {}} run={{ ...view(charm).run!, status: "cleared", offers: ["pearl", "kong"] }} />);
      expect(container.querySelector(`.shop__perk [data-emblem="${charm}"]`), charm).toBeTruthy();
      expect(container.querySelector(".shop__perk")!.textContent).toContain(CHARMS[charm].name);
      unmount();
    }
  });

  it("says an objective is met as it is, and once more when it was the last", () => {
    const before = view();
    const met = (n: number) => ({ ...before, run: { ...before.run!, objectives: before.run!.objectives.map((o, i) => ({ ...o, status: i < n ? ("met" as const) : ("open" as const) })) } });
    expect(seen(met(0), met(1))).toEqual(["objective"]);
    expect(seen(met(2), met(3))).toEqual(["objective", "round"]);
    expect(seen(met(3), met(3))).toEqual([]);
  });
});

describe("the badges", () => {
  function Screen({ now }: { now: RoomView }) {
    return <EffectBadges effects={useEffects(now, nameOf)} />;
  }

  it("come up once and go on their own, and a screen that has just opened shows none", () => {
    vi.useFakeTimers();
    const before = view();
    const after = then(before, 1, { kind: "out", tiles: [] });
    const { rerender } = render(<Screen now={after} />);
    expect(screen.queryByRole("status")).toBeNull();
    const next = then(after, 2, { kind: "out", tiles: [] });
    rerender(<Screen now={next} />);
    expect(screen.getByRole("status").textContent).toBe("Knocked outWest’s tiles are the new wall");
    rerender(<Screen now={{ ...next, version: next.version + 1 }} />);
    act(() => vi.advanceTimersByTime(EFFECT_MS));
    expect(screen.queryByRole("status")).toBeNull();
    vi.useRealTimers();
  });
});

describe("the pictures", () => {
  it("are different for every perk and upgrade, and each has something that moves", () => {
    const drawn = [...CHARM_IDS, ...UPGRADE_IDS].map((id) => {
      const { container, unmount } = render(<Emblem id={id} />);
      expect(container.querySelector(".em"), id).toBeTruthy();
      const { innerHTML } = container.querySelector("svg")!;
      unmount();
      return innerHTML;
    });
    expect(new Set(drawn).size).toBe(drawn.length);
  });

  it("stand beside an upgrade's line of the breakdown, and no other", () => {
    const { container } = render([<LineEmblem key={1} pattern="allChows" row={0} />, <LineEmblem key={2} pattern="upgrade:moon" row={1} />]);
    expect([...container.querySelectorAll("svg")].map((el) => el.dataset.emblem)).toEqual(["moon"]);
  });
});

describe("what is heard", () => {
  const names = (before: RoomView, after: RoomView) => soundsBetween(before, after).map((c) => c.name);

  it("is a sound of its own for a gem, a knockout and an objective, and nothing when nothing happened", () => {
    const before = view();
    expect(names(before, { ...before })).toEqual([]);
    expect(names(before, then(before, 0, { kind: "swap", tiles: ["p5"], denied: 2 }))).toEqual(["gem"]);
    expect(names(before, then(before, 1, { kind: "out", tiles: [] }))).toEqual(["out"]);
    const met = { ...before, run: { ...before.run!, objectives: before.run!.objectives.map((o) => ({ ...o, status: "met" as const })) } };
    const cues = soundsBetween(before, met);
    expect(cues.map((c) => c.name)).toEqual(["objective", "objective", "objective", "round"]);
    expect(new Set(cues.map((c) => c.at)).size).toBe(4);
  });

  it("climbs a note for each upgrade that pays, as its line lights up, and only on the player's win", () => {
    const before = view();
    const line = (key: string) => ({ key, name: "", chinese: "", faan: 1 });
    const patterns = [line("selfDrawn"), line("upgrade:moon"), line("upgrade:pearl")];
    const won = (winner: Seat) =>
      ({ ...before, phase: "handOver", result: { type: "win", winner, from: 2, score: { patterns }, payments: [0, 0, 0, 0], dealerKeeps: false } }) as unknown as RoomView;
    expect(soundsBetween(before, won(0)).filter((c) => c.name === "pays")).toEqual([
      { name: "pays", at: paysAt(1), step: 0 },
      { name: "pays", at: paysAt(2), step: 1 },
    ]);
    expect(names(before, won(1))).not.toContain("pays");
  });

  it("tells choosing a perk, buying, and a perk that works in the shop apart", () => {
    const before = view(null);
    const run = (change: object): RoomView => ({ ...before, run: { ...before.run!, ...change } });
    expect(names(before, run({ charm: "trade" }))).toEqual(["perk"]);
    expect(names(before, run({ upgrades: ["moon"] }))).toEqual(["buy"]);
    expect(names(run({ charm: "haggler" }), run({ charm: "haggler", status: "cleared" }))).toEqual(["shop"]);
    expect(names(run({ charm: "trade" }), run({ charm: "trade", status: "cleared" }))).toEqual([]);
  });
});
