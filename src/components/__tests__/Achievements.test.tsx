// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Earned } from "@/game/achievements";
import type { RoomView } from "@/game/room";
import { AchievementToasts, TOAST_MS } from "../AchievementToasts";
import { PlayerStats, YourGame, formatDuration } from "../GameStats";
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

describe("how a round went", () => {
  function finished(): RoomView {
    const view = tableView(dealt());
    return {
      ...view,
      stats: {
        turnMs: [134_000, 0, 0, 0],
        turns: [20, 0, 0, 0],
        quick: [4, 0, 0, 0],
        pungs: [4, 1, 4, 0],
        chows: [0, 5, 2, 1],
        kongs: [0, 0, 0, 0],
      },
      achievements: [selfMade, pungFu],
    };
  }

  it("say how long your turns took, and who claimed the most", () => {
    render(<PlayerStats view={finished()} name={name} />);
    expect(screen.getByText("Most pungs: Kris and Robot Hanna, 4")).toBeTruthy();
    expect(screen.getByText(`Most chows: ${NAMES[1]}, 5`)).toBeTruthy();
    const kris = screen.getByRole("row", { name: /^Kris/ });
    expect(within(kris).getByText("2m 14s")).toBeTruthy();
    expect(within(kris).getByText("20 turns · 7s each")).toBeTruthy();
    // The computer's turns are not timed.
    expect(within(screen.getByRole("row", { name: /^Robot Hanna/ })).getByText("—")).toBeTruthy();
    expect(screen.getByText("Self-Made 自摸")).toBeTruthy();
  });

  it("leave achievements out at a table that has them off", () => {
    const view = finished();
    render(<PlayerStats view={{ ...view, settings: { ...view.settings, achievements: false } }} name={name} />);
    expect(screen.queryByRole("heading", { name: "Achievements" })).toBeNull();
  });

  it("give a phone its own game in a line, with its achievements", () => {
    render(<YourGame view={finished()} seat={0} />);
    expect(screen.getByText(/2m 14s on 20 turns \(7s each\) · 4 pungs · 0 chows/)).toBeTruthy();
    expect(screen.getByText("Self-Made 自摸")).toBeTruthy();
  });

  it("put times the way people say them", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(45_400)).toBe("45s");
    expect(formatDuration(134_000)).toBe("2m 14s");
    expect(formatDuration(60_000)).toBe("1m 00s");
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
