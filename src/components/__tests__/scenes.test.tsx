// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RoomView } from "@/game/room";
import type { RunView } from "@/game/run";
import { STORY_IDS, sceneOf } from "@/game/story";
import { ArrivalScene, useArrivals } from "../Arrivals";
import { RunEnding, runEnding } from "../RunEnding";
import { BossNote, TierPick } from "../RunKinds";
import { MetCount, ObjectiveList } from "../Objectives";
import { Shop } from "../Shop";
import { ARRIVAL_MS, BOSS_MS, arrivalsOf } from "../arrivals";
import { WALL_LOW, moodOf, seatsAtRisk } from "../moods";
import { soundsBetween } from "../soundsBetween";
import { dealt, tableView } from "./fixtures";

const T0 = 1_000_000;
const base = tableView(dealt(3, T0), T0);
const at = (change: Partial<RoomView>, run: Partial<RunView> = {}): RoomView => ({ ...base, ...change, run: { ...base.run!, ...run } });
const chapter = (story: (typeof STORY_IDS)[number], round: number, first = true, second = true) => ({ story, round, first, second });

describe("who comes back changed", () => {
  it("is everybody whose form is not what it was, on every way through every story, and one boss at the end", () => {
    for (const story of STORY_IDS)
      for (const first of [true, false])
        for (const second of [true, false]) {
          const seen = new Map<string, string | undefined>();
          for (let round = 1; round <= 8; round += 1) {
            const now = chapter(story, round, first, second);
            const arrivals = arrivalsOf({ status: "playing", chapter: now });
            const expected = sceneOf(now).table.filter((r) => r.form && (r.form === "demon" || (seen.has(r.sign) && seen.get(r.sign) !== r.form)));
            expect(arrivals.map((a) => a.sign), `${story} ${round}`).toEqual(expected.map((r) => r.sign));
            for (const a of arrivals) expect(a.was).toBe(seen.get(a.sign));
            expect(arrivals.filter((a) => a.boss)).toHaveLength(round === 8 ? 1 : 0);
            for (const r of sceneOf(now).table) seen.set(r.sign, r.form);
          }
        }
    expect(arrivalsOf({ status: "cleared", chapter: chapter("smith", 8) })).toEqual([]);
    expect(arrivalsOf({ status: "playing", chapter: null })).toEqual([]);
  });

  it("each has the table in turn, heard as they come on, and is gone", () => {
    vi.useFakeTimers();
    const view = at({ gameId: base.gameId + 1 }, { round: 8, chapter: chapter("smith", 8), boss: "iron" });
    function Stage() {
      const { arrival, key } = useArrivals(view, true);
      return arrival ? <ArrivalScene key={key} arrival={arrival} view={view} /> : <p>done</p>;
    }
    const { container, unmount } = render(<Stage />);
    expect(container.querySelector(".arrival--boss")).toBeNull();
    act(() => void vi.advanceTimersByTime(ARRIVAL_MS + 10));
    expect(container.querySelector(".arrival--boss")!.textContent).toContain("Cold Iron");
    act(() => void vi.advanceTimersByTime(BOSS_MS + 10));
    expect(screen.getByText("done")).toBeTruthy();
    unmount();
    vi.useRealTimers();
    const heard = soundsBetween(base, view).filter((c) => c.name === "rebuilt" || c.name === "boss");
    expect(heard.map((c) => c.name)).toEqual(["rebuilt", "boss"]);
    expect(heard[1].at! - heard[0].at!).toBe(ARRIVAL_MS);
  });
});

describe("how the opponents take it", () => {
  const lying = (seat: number) => base.players.map((p, i) => ({ ...p, flowers: [], melds: i === seat ? [{ type: "pung", concealed: false, tiles: [{ id: "a", code: "we" }, { id: "b", code: "we" }, { id: "c", code: "we" }] }] : [] })) as RoomView["players"];

  it("marks who the wall would knock out only once it is nearly gone, and is heard once", () => {
    const players = lying(2);
    const before = at({ players, wallCount: WALL_LOW + 1 });
    const low = at({ players, wallCount: WALL_LOW });
    expect(seatsAtRisk(before)).toEqual([]);
    expect(seatsAtRisk(low)).toEqual([2]);
    expect(moodOf(low, 2, [])).toBe("risk");
    expect(moodOf(low, 1, [])).toBeNull();
    expect(soundsBetween(before, low).map((c) => c.name)).toContain("low");
    expect(soundsBetween(low, at({ players, wallCount: WALL_LOW - 1 })).map((c) => c.name)).not.toContain("low");
  });

  it("shows a win, the tile that gave it away, a gem and a knockout", () => {
    const won = at({ phase: "handOver", result: { type: "win", winner: 1, from: 3, score: null, payments: [0, 8, 0, -8], dealerKeeps: false } });
    expect([1, 2, 3].map((s) => moodOf(won, s as 1, []))).toEqual(["won", null, "lost"]);
    expect(moodOf(base, 2, [{ key: "k", emblem: "gem", title: "", detail: "", flights: [], about: 2 }])).toBe("denied");
    expect(moodOf(at({ players: base.players.map((p) => ({ ...p, out: true })) }), 1, [])).toBe("out");
  });
});

describe("the end of a run", () => {
  const round = (n: number, bestFaan: number, cleared = true) => ({ round: n, cleared, objectives: [], hands: 4, wins: 2, bestFaan, chips: 130 + n });

  it("is staged once the last round is cleared or the run is lost, and at no other time", () => {
    const eight = Array.from({ length: 8 }, (_, i) => round(i + 1, i === 4 ? 6 : 2));
    const won = at({}, { status: "cleared", round: 8, roundsToWin: 8, rounds: eight, charm: "reach", upgrades: ["redDragon", "greenDragon"] }).run!;
    expect(runEnding(won)).toBe("won");
    expect(runEnding({ ...won, round: 7 })).toBeNull();
    expect(runEnding({ ...won, round: 9 })).toBeNull();
    const { container, unmount } = render(<RunEnding run={won} />);
    expect(container.textContent).toContain("6 faan in round 5");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Long Reach", "Red Lantern", "Jade Seal", "Dragon Court"]);
    unmount();
    // Given up before a hand was won: nothing to boast of, and nothing breaks.
    render(<RunEnding run={{ ...won, status: "abandoned", rounds: [], charm: null, upgrades: [] }} />);
    expect(screen.getByRole("region").textContent).toContain("no hand won");
    expect(soundsBetween(at({}, { ...won, status: "playing" }), at({ phase: "gameOver" }, won)).map((c) => c.name)).toContain("triumph");
    expect(soundsBetween(at({}, { status: "playing" }), at({ phase: "gameOver" }, { status: "lost" })).map((c) => c.name)).toContain("curtain");
  });
});

describe("the shop's other business", () => {
  const open = at({}, { status: "cleared", charm: "reach", purse: 25, rerollCost: 20, offers: ["greenDragon", "kong"], upgrades: ["redDragon", "whiteDragon"] }).run!;

  it("puts out others for a price, and buys back for half, saying what that ends", () => {
    const onShop = vi.fn();
    const { rerender } = render(<Shop run={open} busy={false} onShop={onShop} />);
    fireEvent.click(screen.getByRole("button", { name: "See other upgrades for 20 chips" }));
    expect(screen.queryByRole("list", { name: /Sell back/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sell…" }));
    const list = screen.getByRole("list", { name: /Sell back/ });
    expect(list.textContent).toContain("Ends Dragon Court");
    fireEvent.click(within(list).getByRole("button", { name: "Sell Red Lantern for 20 chips" }));
    expect(onShop.mock.calls.map(([c]) => c)).toEqual([{ type: "reroll" }, { type: "sell", upgrade: "redDragon" }]);
    rerender(<Shop run={{ ...open, purse: 19 }} busy={false} onShop={onShop} />);
    expect(screen.getByRole("button", { name: /See other upgrades/ }).hasAttribute("disabled")).toBe(true);
    const run = (change: Partial<RunView>) => at({ phase: "gameOver" }, { ...open, ...change });
    expect(soundsBetween(run({}), run({ upgrades: ["redDragon"] })).map((c) => c.name)).toContain("sell");
    expect(soundsBetween(run({}), run({ rerollCost: 30 })).map((c) => c.name)).toContain("reroll");
  });

  it("says which objectives an offer helps with, and which upgrades moved one", () => {
    const honors = { kind: "honors" as const, target: 2, title: "Honors", status: "open" as const, progress: "1 of 2", by: ["shrine" as const] };
    const { container } = render(<Shop run={{ ...open, offers: ["shrine", "kong"], objectives: [honors] }} busy={false} onShop={() => {}} />);
    expect([...container.querySelectorAll(".shop__helps")].map((el) => el.textContent)).toEqual(["Helps with: claim 2 Wind or Dragon sets"]);
    const list = render(<ObjectiveList objectives={[honors]} />);
    expect(list.container.textContent).toContain("1 of 2 · Family Shrine");
    const count = render(<MetCount run={{ ...open, status: "playing", objectives: [honors], upgrades: ["grace"] }} />);
    expect(count.container.textContent).toContain("one may be missed");
  });

  it("offers a harder run only to somebody who has won one, and names the boss’s rule only when there is one", () => {
    const onChoose = vi.fn();
    const run = at({}, { status: "opening", tier: 0, tierOpen: 0 }).run!;
    const { container, rerender } = render(<TierPick run={run} busy={false} onChoose={onChoose} />);
    expect(container.textContent).toBe("");
    rerender(<TierPick run={{ ...run, tierOpen: 1 }} busy={false} onChoose={onChoose} />);
    fireEvent.click(screen.getByRole("button", { name: /Back Alley/ }));
    fireEvent.click(screen.getByRole("button", { name: /Gambling Den/ }));
    expect(onChoose.mock.calls).toEqual([[1]]);
    const note = render(<BossNote run={{ ...run, status: "cleared", boss: "eclipse" }} />);
    expect(note.container.textContent).toContain("Next, the boss · New Moon");
    note.rerender(<BossNote run={run} />);
    expect(note.container.textContent).toBe("");
  });
});
