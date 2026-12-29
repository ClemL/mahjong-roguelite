// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RunSummary } from "@/game/run";
import { RunHistoryPage } from "../RunHistory";
import { runEnd, runEndText } from "../runText";

const DAY = 24 * 60 * 60 * 1000;
const run = (id: string, change: Partial<RunSummary> = {}): RunSummary => ({
  id, startedAt: Date.now() - 1000, endedAt: null, outcome: "lost", roundsCleared: 2, objectivesMet: 9, handsPlayed: 12, handsWon: 5, bestFaan: 4, ...change,
});

const answerWith = (body: unknown, ok = true) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body })));

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("how a run ended", () => {
  it("says the round and what was missed, and makes do where an older run did not keep them", () => {
    const now = Date.now();
    expect(runEndText(run("a", { round: 3, missed: [{ kind: "honors", target: 2 }] }), now)).toMatch(/^Lost in round 3\. Missed: [a-z].*\.$/);
    expect(runEndText(run("a"), now)).toBe("Lost in round 3.");
    expect(runEndText(run("a", { outcome: "won", roundsCleared: 8 }), now)).toBe("All 8 rounds cleared.");
    expect(runEndText(run("a", { outcome: "won", roundsCleared: 10 }), now)).toContain("2 more");
    expect(runEndText(run("a", { outcome: "abandoned", round: 4 }), now)).toBe("Given up in round 4.");
  });

  it("does not call a run under way once its table is gone", () => {
    const now = Date.now();
    expect(runEnd({ outcome: "playing", startedAt: now - DAY }, now)).toBe("playing");
    expect(runEnd({ outcome: "playing", startedAt: now - 4 * DAY }, now)).toBe("unfinished");
    expect(runEnd({ outcome: "won", startedAt: now - 4 * DAY }, now)).toBe("won");
  });
});

describe("the run history page", () => {
  it("shows each run's tier, build, daily result and end, and sorts them out by kind", async () => {
    window.localStorage.setItem("hk-mahjong.profile", "11111111-1111-4111-8111-111111111111");
    answerWith({
      kept: true,
      runs: [
        run("d2", { daily: "2026-12-01", roundsCleared: 5, charm: "reach", upgrades: ["redDragon", "greenDragon"] }),
        run("d1", { daily: "2026-12-01", roundsCleared: 2 }),
        run("hard", { tier: 2, outcome: "won", roundsCleared: 8 }),
        run("old", { found: { met: [], bought: ["kong"] } as RunSummary["found"] }),
      ],
    });
    render(<RunHistoryPage />);
    const items = () => document.querySelectorAll<HTMLElement>(".past-run");
    await screen.findByRole("heading", { name: /Won/ });
    expect(items()).toHaveLength(4);
    const [best, worse, hard, old] = items();
    expect(best.textContent).toContain("Daily run · Dec 1, 2026");
    expect(best.textContent).toContain("Best of 2 tries");
    expect(within(best).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Long Reach perk", "Red Lantern", "Jade Seal", "Dragon Court synergy"]);
    expect(worse.textContent).toContain("Best that day: 5 of 8 rounds");
    expect(hard.textContent).toContain("Gambling Den");
    expect(old.textContent).toContain("Teahouse");
    expect(old.textContent).toContain("Fourth Wheel");
    fireEvent.click(screen.getByRole("button", { name: /^Daily/ }));
    expect(items()).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /^Won/ }));
    expect(items()).toHaveLength(1);
  });

  it("asks for nothing where nobody has played, and can try again when the runs cannot be read", async () => {
    answerWith({}, false);
    const { unmount } = render(<RunHistoryPage />);
    await screen.findByText(/No runs on record/);
    expect(fetch).not.toHaveBeenCalled();
    unmount();
    window.localStorage.setItem("hk-mahjong.profile", "11111111-1111-4111-8111-111111111111");
    render(<RunHistoryPage />);
    await screen.findByRole("alert");
    answerWith({ kept: false, runs: [] });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText(/No runs on record/);
    await screen.findByText(/forgotten when the server restarts/);
  });
});
