// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ACHIEVEMENTS, type Earned } from "@/game/achievements";
import type { RoomView } from "@/game/room";
import { AchievementToasts, TOAST_MS } from "../AchievementToasts";
import { AchievementBoard } from "../Achievements";
import { PlayerStats, YourGame } from "../GameStats";
import { Shop } from "../Shop";
import { TableLobby } from "../TableLobby";
import { NAMES, dealt, empty, fakeApi, lobby, phoneView, sound, tableView } from "./fixtures";

const name = (seat: number) => NAMES[seat];

function withEarned(view: RoomView, earned: Earned[], change: Partial<RoomView> = {}): RoomView {
  return { ...view, achievements: earned, ...change };
}

const selfMade: Earned = { id: "selfMade", seat: 0, name: "Kris", round: 1, hand: 2 };
const pungFu: Earned = { id: "pungFu", seat: 0, name: "Kris", round: 1, hand: 3 };

describe("achievement toasts", () => {
  it("pop up only what is earned after the screen opened, and go again on their own", () => {
    vi.useFakeTimers();
    const base = tableView(dealt());
    // Earned before this screen looked: not popped up again.
    const { rerender } = render(<AchievementToasts view={withEarned(base, [selfMade])} />);
    expect(screen.queryByText("Self-Made 自摸")).toBeNull();

    rerender(<AchievementToasts view={withEarned(base, [selfMade, pungFu])} />);
    expect(screen.getByText("Pung Fu")).toBeTruthy();
    act(() => vi.advanceTimersByTime(TOAST_MS));
    expect(screen.queryByText("Pung Fu")).toBeNull();
    vi.useRealTimers();
  });

  it("carry on across the rounds of a run, and start again with a new one", () => {
    const base = phoneView(dealt());
    const { rerender } = render(<AchievementToasts view={withEarned(base, [selfMade])} />);
    // The next round is another deal, but the same run: nothing is new.
    const next = { gameId: base.gameId + 1 };
    rerender(<AchievementToasts view={withEarned(base, [selfMade], next)} />);
    expect(screen.queryByText("Self-Made 自摸")).toBeNull();
    rerender(<AchievementToasts view={withEarned(base, [selfMade, pungFu], next)} />);
    expect(screen.getByText("Pung Fu")).toBeTruthy();

    const run = { ...base.run!, id: "another-run" };
    rerender(<AchievementToasts view={withEarned(base, [{ ...selfMade, id: "offTheMark" }], { run })} />);
    expect(screen.getByText("Off the Mark")).toBeTruthy();
  });
});

describe("what achievements unlock", () => {
  it("is on the toast the first time ever, and only then", () => {
    const base = phoneView(dealt());
    const { rerender } = render(<AchievementToasts view={withEarned(base, [])} />);
    rerender(<AchievementToasts view={withEarned(base, [selfMade, { ...pungFu, first: true }])} />);
    expect(screen.getAllByText(/^From your next run/).map((e) => e.textContent)).toEqual(["From your next run: +10 starting chips"]);
    expect(screen.getByText("New achievement")).toBeTruthy();
  });

  it("does not pop up what was earned while they were switched off", () => {
    const base = phoneView(dealt());
    const off = { settings: { ...base.settings, achievements: false } };
    const { rerender } = render(<AchievementToasts view={withEarned(base, [], off)} />);
    rerender(<AchievementToasts view={withEarned(base, [selfMade])} />);
    expect(screen.queryByText("Self-Made 自摸")).toBeNull();
    rerender(<AchievementToasts view={withEarned(base, [selfMade, pungFu])} />);
    expect(screen.getByText("Pung Fu")).toBeTruthy();
  });

  it("is listed for every one, with how far the long ones have got", () => {
    render(<AchievementBoard past={{ earned: ["offTheMark"], roundsCleared: 4, handsWon: 12 }} />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(ACHIEVEMENTS.length);
    expect(items[0].textContent).toMatch(/Off the Mark.*\+10 starting chips.*, earned/);
    expect(screen.getByText("Clear 10 rounds, over all your runs · 4 of 10")).toBeTruthy();
  });

  it("shows in the shop as a lower price, with what is rare said in words", () => {
    const base = phoneView(dealt()).run!;
    const run = { ...base, status: "cleared" as const, purse: 100, offers: ["redDragon", "pearl"] as const, terms: { ...base.terms, discount: 10 } };
    render(<Shop run={{ ...run, offers: [...run.offers] }} busy={false} onShop={() => {}} />);
    expect(screen.getByRole("button", { name: "Buy Red Lantern for 36 chips" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /for 135 chips, 35 more/ })).toHaveProperty("disabled", true);
    expect(screen.getByText("Legendary")).toBeTruthy();
  });
});

describe("how a round went", () => {
  function finished(): RoomView {
    const view = tableView(dealt());
    return {
      ...view,
      stats: {
        pungs: [4, 1, 4, 0],
        chows: [0, 5, 2, 1],
        kongs: [0, 0, 0, 0],
      },
      achievements: [selfMade, pungFu],
    };
  }

  it("say who claimed the most, and what each made", () => {
    render(<PlayerStats view={finished()} name={name} />);
    expect(screen.getByText(`Most pungs: Kris and ${NAMES[2]}, 4`)).toBeTruthy();
    expect(screen.getByText(`Most chows: ${NAMES[1]}, 5`)).toBeTruthy();
    const kris = screen.getByRole("row", { name: /^Kris/ });
    expect(within(kris).getAllByRole("cell").map((c) => c.textContent)).toEqual(["4", "0"]);
    // Nobody is on a clock, so nothing says how long a turn took.
    expect(screen.queryByText(/time|each/i)).toBeNull();
    expect(screen.getByText("Self-Made 自摸")).toBeTruthy();
  });

  it("leave achievements out at a table that has them off", () => {
    const view = finished();
    render(<PlayerStats view={{ ...view, settings: { ...view.settings, achievements: false } }} name={name} />);
    expect(screen.queryByRole("heading", { name: "Achievements" })).toBeNull();
  });

  it("give a phone its own game in a line, with its achievements", () => {
    render(<YourGame view={finished()} seat={0} />);
    expect(screen.getByText("4 pungs · 0 chows")).toBeTruthy();
    expect(screen.getByText("Self-Made 自摸")).toBeTruthy();
  });

});

describe("the lobby", () => {
  it("shows the code until a phone is seated, and only then starts a run", () => {
    const table = (room: ReturnType<typeof lobby>) => ({ ...tableView(room), ticket: "a-ticket", progressKept: true });
    const none = table(empty());
    const api = fakeApi(none);
    const { unmount } = render(<TableLobby api={api} view={none} sound={sound} />);
    expect(screen.getByRole("img", { name: "Scan with your phone to sit down" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start the run" })).toHaveProperty("disabled", true);
    unmount();

    const seated = table(lobby());
    const ready = fakeApi(seated);
    render(<TableLobby api={ready} view={seated} sound={sound} />);
    expect(screen.queryByRole("img", { name: "Scan with your phone to sit down" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Kris is seated" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start the run" }));
    expect(ready.control).toHaveBeenLastCalledWith({ type: "start" });
  });
});
