// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { HandRecord } from "@/game/engine";
import type { RoomView } from "@/game/room";
import type { Seat } from "@/game/tiles";
import { TableTop } from "../TableTop";
import { PhoneResult } from "../PhoneResult";
import { PhoneView } from "../PhoneView";
import { NAMES, dealt, fakeApi, phoneView, sound, tableView } from "./fixtures";
import { cardFileName, scoreCard } from "../scoreCard";
import { autoPlayHand } from "@/game/controller";
import { createRng } from "@/game/rng";

/** A felt measured at a landscape tablet's size, as soon as it is observed. */
function feltSize(width = 1264, height = 700) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback(
          [{ target, contentRect: { width, height } } as unknown as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );
}

const score = {
  faan: 3,
  scoredFaan: 3,
  value: 8,
  limitReached: false,
  patterns: [{ key: "allChows", chinese: "平糊", name: "All Sequences", faan: 3 }],
};

/** Kris threw the tile Steven went out on; Srini and James each paid half. */
function discardWin(view: RoomView): RoomView {
  return {
    ...view,
    phase: "handOver",
    result: { type: "win", winner: 2, from: 0, score, payments: [-8, -4, 16, -4], dealerKeeps: false },
  };
}

/** Kris threw a tile Srini and Steven both went out on, at a table that pays every winner. */
function twoWinners(view: RoomView): RoomView {
  const steven = { ...score, faan: 4, scoredFaan: 4, value: 16 };
  return {
    ...view,
    phase: "handOver",
    config: { ...view.config, multipleWinners: true },
    result: {
      type: "win",
      winner: 1,
      from: 0,
      score,
      others: [{ winner: 2, score: steven }],
      payments: [-24, 12, 24, -12],
      dealerKeeps: false,
    },
  };
}

const history: HandRecord[] = [
  { handNumber: 1, roundWind: "we", dealer: 0, type: "win", winner: 2, from: 0, faan: 3, value: 8, payments: [-8, -4, 16, -4], scores: [-8, -4, 16, -4], pattern: { name: "All Sequences", chinese: "平糊" } },
  { handNumber: 2, roundWind: "we", dealer: 1, type: "washout", winner: null, from: null, faan: null, value: null, payments: [0, 0, 0, 0], scores: [-8, -4, 16, -4] },
  { handNumber: 3, roundWind: "we", dealer: 2, type: "win", winner: 1, from: null, faan: 6, value: 32, payments: [-32, 96, -32, -32], scores: [-40, 92, -16, -36], pattern: { name: "Half Flush", chinese: "混一色" } },
  { handNumber: 4, roundWind: "we", dealer: 3, type: "win", winner: 3, from: 0, faan: 4, value: 16, payments: [-16, -8, -8, 32], scores: [-56, 84, -24, -4] },
];

/** Round 2 over, both of its objectives met unless the run was lost. */
function gameOver(view: RoomView, status: "cleared" | "lost" = "cleared"): RoomView {
  const objective = (title: string, met: boolean) =>
    ({ kind: "winHands", target: 1, title, progress: met ? "1 of 1" : "0 of 1", status: met ? "met" : "failed" }) as const;
  return {
    ...view,
    phase: "gameOver",
    run: {
      ...view.run!,
      round: 2,
      status,
      objectives: [objective("Win a hand", true), objective("Win on a tile you drew yourself", status === "cleared")],
    },
    history,
    scores: [-56, 84, -24, -4],
    result: { type: "win", winner: 3, from: 0, score, payments: [-16, -8, -8, 32], dealerKeeps: false },
  };
}

describe("the table's hand result", () => {
  it("says who threw the tile, who paid half, and how the table settles up", () => {
    feltSize();
    const over = discardWin(tableView(dealt()));
    render(<TableTop api={fakeApi(over)} view={over} sound={sound} />);
    const sheet = screen.getByRole("dialog", { name: "Hand result" });
    const rows = Array.from(sheet.querySelectorAll(".who-pays__row"));
    expect(rows.map((r) => r.querySelector(".who-pays__name")!.textContent)).toEqual([
      NAMES[0],
      NAMES[1],
      NAMES[3],
      NAMES[2],
    ]);
    expect(rows.map((r) => r.querySelector(".who-pays__role")!.textContent)).toEqual([
      "threw the tile",
      "half share",
      "half share",
      "winner",
    ]);
    // The bars are drawn to scale against the biggest movement: the winner's.
    expect(rows.map((r) => (r.querySelector(".who-pays__bar") as HTMLElement).style.getPropertyValue("--share"))).toEqual([
      "0.5",
      "0.25",
      "0.25",
      "1",
    ]);
    expect(within(sheet).getByText("Others pay half · house rule")).toBeTruthy();
    expect(within(sheet).getByText(`The deal moves on · ${NAMES[1]} deals hand ${over.handNumber + 1}`)).toBeTruthy();
  });

  it("names every winner on one discard, shows each hand, and says who paid each", () => {
    feltSize();
    const over = twoWinners(tableView(dealt()));
    render(<TableTop api={fakeApi(over)} view={over} sound={sound} />);
    const sheet = screen.getByRole("dialog", { name: "Hand result" });
    expect(within(sheet).getByRole("heading", { name: `${NAMES[1]} and ${NAMES[2]} win 食糊` })).toBeTruthy();
    expect(within(sheet).getByText(/two winners 雙響/)).toBeTruthy();
    expect(within(sheet).getByRole("heading", { name: `${NAMES[2]} won on it too · 4 faan` })).toBeTruthy();
    expect(within(sheet).getByRole("heading", { name: `Faan · ${NAMES[2]}` })).toBeTruthy();
    const rows = Array.from(sheet.querySelectorAll(".who-pays__row"));
    const roles = Object.fromEntries(
      rows.map((r) => [r.querySelector(".who-pays__name")!.textContent, r.querySelector(".who-pays__role")!.textContent]),
    );
    expect(roles).toEqual({
      [NAMES[0]]: "threw the tile",
      [NAMES[1]]: "winner",
      [NAMES[2]]: "winner",
      [NAMES[3]]: "half of each",
    });
    expect(within(sheet).getByText("Every winner paid 雙響 · Others pay half · house rule")).toBeTruthy();
  });

  it("ends the round, not deals another hand, once the deal is back with the player", () => {
    feltSize();
    const last = { ...discardWin(tableView(dealt())), dealership: 3, dealer: 3 as Seat };
    render(<TableTop api={fakeApi(last)} view={last} sound={sound} />);
    expect(screen.getAllByRole("button", { name: "Finish the round" })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Next hand" })).toBeNull();
    expect(screen.getByText("The deal is back with you. That was the last hand of the round.")).toBeTruthy();
  });

  it("says when an objective has been missed for good, and plays the round out all the same", () => {
    feltSize();
    const base = discardWin(tableView(dealt()));
    const lost: RoomView = { ...base, run: { ...base.run!, roundLost: true } };
    render(<TableTop api={fakeApi(lost)} view={lost} sound={sound} />);
    expect(screen.getAllByRole("button", { name: "Next hand" })).toHaveLength(2);
    expect(screen.getByText("An objective can no longer be met. The round plays on, and the run ends with it.")).toBeTruthy();
  });
});

describe("the end of a round", () => {
  it("says it was cleared, objective by objective, ranks everyone, and goes on to the next", () => {
    feltSize();
    const over = gameOver(tableView(dealt()));
    const api = fakeApi(over);
    render(<TableTop api={api} view={over} sound={sound} />);
    const sheet = screen.getByRole("dialog", { name: "Round summary" });
    expect(within(sheet).getByRole("heading", { level: 2 }).textContent).toBe("Round 2 cleared");
    expect(within(sheet).getByText("2 of 2 met")).toBeTruthy();
    const standings = Array.from(sheet.querySelectorAll(".standings__row"));
    expect(standings.map((r) => r.querySelector(".standings__name")!.textContent)).toEqual([1, 3, 2, 0].map((i) => NAMES[i]));
    expect(standings.map((r) => r.querySelector(".standings__count")!.textContent)).toEqual(["184", "96", "76", "44"]);
    const stats = Array.from(sheet.querySelectorAll(".game-stat")).map((x) => x.textContent);
    expect(stats).toEqual([
      `Biggest hand6 faan${NAMES[1]}, hand 3 · Half Flush 混一色`,
      "Self-draws1of 3 wins · 自摸",
      `Threw the most winners2${NAMES[0]}`,
      "Washouts1of 4 hands · 流局",
    ]);
    fireEvent.click(within(sheet).getByRole("button", { name: "Start round 3" }));
    expect(api.control).toHaveBeenCalledWith({ type: "advance" });
  });

  it("sells upgrades once the round is cleared: what each costs, what is bought, and what is out of reach", () => {
    feltSize();
    const cleared = gameOver(tableView(dealt()));
    const over: RoomView = {
      ...cleared,
      run: { ...cleared.run!, purse: 44, offers: ["redDragon", "dots", "kong"], upgrades: ["kong"] },
    };
    const api = fakeApi(over);
    const { unmount } = render(<TableTop api={api} view={over} sound={sound} />);
    const shop = within(screen.getByRole("region", { name: "Shop" }));
    expect(shop.getByRole("status").textContent).toBe("44 chips to spend");
    expect(shop.getByText(/^\+3 faan for a set of Red Dragons, or \+2 for the pair/)).toBeTruthy();
    expect(shop.getByText("✓ Bought")).toBeTruthy();
    expect(shop.getByRole("button", { name: "Buy Loose Change for 110 chips, 66 more than you have" })).toHaveProperty("disabled", true);
    fireEvent.click(shop.getByRole("button", { name: "Buy Red Lantern for 40 chips" }));
    expect(api.control).toHaveBeenLastCalledWith({ type: "buy", upgrade: "redDragon" });
    unmount();

    // The same shop on the phone, and none after a miss.
    const phone = fakeApi(over);
    const held = render(<PhoneView api={phone} view={over} sound={sound} />);
    fireEvent.click(screen.getByRole("button", { name: "Buy Red Lantern for 40 chips" }));
    expect(phone.act).toHaveBeenLastCalledWith({ type: "buy", upgrade: "redDragon" });
    held.unmount();
    const lost = { ...over, run: { ...over.run!, status: "lost" as const } };
    render(<TableTop api={fakeApi(lost)} view={lost} sound={sound} />);
    expect(screen.queryByRole("region", { name: "Shop" })).toBeNull();
    // What the run had is still listed.
    expect(within(screen.getByRole("dialog")).getByText("Fourth Wheel", { selector: ".upgrade__name" })).toBeTruthy();
  });

  it("says an objective was missed when the run is over, and starts another", () => {
    feltSize();
    const over = gameOver(tableView(dealt()), "lost");
    const api = fakeApi(over);
    render(<TableTop api={api} view={over} sound={sound} />);
    const sheet = screen.getByRole("dialog", { name: "Round summary" });
    expect(within(sheet).getByRole("heading", { level: 2 }).textContent).toBe("Run over");
    expect(within(sheet).getByText("Round 2 ended with one objective missed.")).toBeTruthy();
    expect(within(sheet).getByText("Missed")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "New run" }));
    expect(api.control).toHaveBeenCalledWith({ type: "start" });
  });

  it("says when the round could not be saved to the player's progress", () => {
    feltSize();
    const over = { ...gameOver(tableView(dealt())), progressSaved: false };
    render(<TableTop api={fakeApi(over)} view={over} sound={sound} />);
    expect(screen.getByText(/could not be saved to your progress/)).toBeTruthy();
  });

  it("draws everyone's chips hand by hand, named at the end of each line, with the same numbers as a table", () => {
    feltSize();
    const over = gameOver(tableView(dealt()));
    const { container } = render(<TableTop api={fakeApi(over)} view={over} sound={sound} />);
    const sheet = screen.getByRole("dialog", { name: "Round summary" });

    expect(container.querySelectorAll(".chips-chart__line")).toHaveLength(4);
    const labels = Array.from(container.querySelectorAll(".chips-chart__label")).map((l) => l.textContent);
    // A name too long for the margin is cut short; its number never is.
    expect(labels[0]).toBe("Kris 44");
    [184, 76, 96].forEach((chips, i) => {
      expect(labels[i + 1]!.startsWith(NAMES[i + 1].slice(0, 7))).toBe(true);
      expect(labels[i + 1]!.endsWith(` ${chips}`)).toBe(true);
    });

    // The keyboard steps the crosshair through the hands, as a pointer would.
    const chart = container.querySelector(".chips-chart") as HTMLElement;
    fireEvent.focus(chart);
    fireEvent.keyDown(chart, { key: "ArrowLeft" });
    const tip = container.querySelector(".chips-chart__tip")!;
    expect(tip.querySelector(".chips-chart__tip-title")!.textContent).toBe("Hand 3");
    expect(tip.querySelector(".chips-chart__tip-what")!.textContent).toBe(
      `${NAMES[1]} self-drawn · Half Flush, 6 faan`,
    );

    fireEvent.click(within(sheet).getByRole("button", { name: "Hand by hand" }));
    const rows = Array.from(sheet.querySelectorAll(".chips-table tbody tr"));
    expect(rows).toHaveLength(history.length + 1);
    expect(rows[2].textContent).toContain("Washed out 流局");
  });
});

describe("the round as a picture", () => {
  it("says what the round summary says, so the picture and the screen agree", () => {
    const view = gameOver(tableView(dealt()));
    const card = scoreCard(view, (s) => NAMES[s]);
    expect(card.title).toBe("Round 2 cleared");
    expect(card.rows.map((r) => [r.place, r.name, r.delta])).toEqual([
      [1, NAMES[1], 84],
      [2, NAMES[3], -4],
      [3, NAMES[2], -24],
      [4, NAMES[0], -56],
    ]);
    expect(card.facts.map((f) => f.label)).toEqual([
      "Biggest hand",
      "Self-draws",
      "Threw the most winners",
      "Washouts",
    ]);
    expect(card.facts[0]).toMatchObject({ value: "6 faan", note: `${NAMES[1]}, hand 3 · Half Flush 混一色` });

    feltSize();
    render(<TableTop api={fakeApi(view)} view={view} sound={sound} />);
    const sheet = screen.getByRole("dialog", { name: "Round summary" });
    expect(within(sheet).getByRole("heading", { name: card.title })).toBeTruthy();
    expect(within(sheet).getByText(card.facts[0].note)).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "Share scores" })).toBeTruthy();
  });

  it("names the file after the round and the minute it was made", () => {
    const view = gameOver(tableView(dealt()));
    expect(cardFileName(view, new Date(2026, 9, 24, 19, 5))).toBe("mahjong-round-2-20261024_1905.png");
  });
});

describe("a phone's hand result", () => {
  it("says what the hand cost this phone and why, beside the whole table's chips", () => {
    const view = discardWin(phoneView(dealt()));
    render(<PhoneResult view={view} seat={0} nameOf={(s) => NAMES[s]} onHide={() => {}} onward={null} busy={false} onShop={() => {}} />);
    expect(document.querySelector(".phone-result__big")!.textContent).toBe("−8");
    expect(screen.getByText("You threw the winning tile, so you pay the full share.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: `${NAMES[2]} wins 食糊` })).toBeTruthy();
    const rows = Array.from(document.querySelectorAll(".phone-result__row"));
    expect(rows.map((r) => r.querySelector(".phone-result__delta")!.textContent)).toEqual(["+16", "−4", "−4", "−8"]);
  });

  it("tells the one who threw it that they pay every winner, and a winner that another won too", async () => {
    const thrower = twoWinners(phoneView(dealt()));
    const { unmount } = render(<PhoneResult view={thrower} seat={0} nameOf={(s) => NAMES[s]} onHide={() => {}} onward={null} busy={false} onShop={() => {}} />);
    expect(
      screen.getByText(`You threw the tile ${NAMES[1]} and ${NAMES[2]} both won on, so you pay each of them.`),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: `${NAMES[1]} and ${NAMES[2]} win 食糊` })).toBeTruthy();
    unmount();

    // The same tile, thrown by the last seat and won on by the player as well.
    const base = twoWinners(phoneView(dealt()));
    const view: RoomView = {
      ...base,
      result: { ...base.result!, winner: 1, from: 3, others: [{ winner: 0, score: { ...score, faan: 4, scoredFaan: 4 } }], payments: [24, 12, -12, -24] },
    };
    render(<PhoneResult view={view} seat={0} nameOf={(s) => NAMES[s]} onHide={() => {}} onward={null} busy={false} onShop={() => {}} />);
    expect(screen.getByRole("heading", { name: `You and ${NAMES[1]} win 食糊` })).toBeTruthy();
    expect(screen.getByText(`Off ${NAMES[3]}'s discard, which ${NAMES[1]} won on too.`)).toBeTruthy();
    // The player's own hand and faan, not the first winner's.
    expect(await screen.findByText("Yours: 4 faan", {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByText(`${NAMES[1]} won on it too · 3 faan`)).toBeTruthy();
  });

  it("sits above the hand, and can be put aside and brought back", () => {
    const view = discardWin(phoneView(dealt()));
    const { container } = render(<PhoneView api={fakeApi(view)} view={view} sound={sound} />);
    const result = screen.getByRole("region", { name: "Hand result" });
    // The hand is never under it: the result is a row of the phone, not a layer over the hand.
    expect(result.contains(container.querySelector(".phone__hand"))).toBe(false);
    expect(container.querySelector(".phone--result")).not.toBeNull();

    fireEvent.click(within(result).getByRole("button", { name: "Hide" }));
    expect(screen.queryByRole("region", { name: "Hand result" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Result" }));
    expect(screen.getByRole("region", { name: "Hand result" })).toBeTruthy();
  });

  it("goes on to the next hand, from the result or with it put aside", () => {
    const view = discardWin(phoneView(dealt()));
    const api = fakeApi(view);
    render(<PhoneView api={api} view={view} sound={sound} />);
    const result = screen.getByRole("region", { name: "Hand result" });
    fireEvent.click(within(result).getByRole("button", { name: "Next hand" }));
    expect(api.act).toHaveBeenLastCalledWith({ type: "advance" });
    fireEvent.click(within(result).getByRole("button", { name: "Hide" }));
    expect(screen.getByRole("button", { name: "Next hand" })).toBeTruthy();
  });

  it("shows the round's objectives and the player's progress once it is over", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({
        totals: { runs: 3, runsWon: 1, bestRound: 4, roundsCleared: 6, objectivesMet: 14, handsPlayed: 40, handsWon: 12, bestFaan: 7 },
        past: { earned: ["offTheMark", "bigFish"], roundsCleared: 6, handsWon: 12 },
        recent: [],
        kept: true,
      }),
    );
    const view = gameOver(phoneView(dealt()));
    const api = fakeApi(view);
    render(<PhoneView api={api} view={view} sound={sound} />);
    const summary = within(screen.getByRole("region", { name: "Round summary" }));
    expect(summary.getByText("Round 2 cleared")).toBeTruthy();
    expect(summary.getByText("Win on a tile you drew yourself")).toBeTruthy();
    expect(summary.getByText("44 chips · −56")).toBeTruthy();
    expect(await summary.findByText("7 faan")).toBeTruthy();
    expect(summary.getByText("2 of 16")).toBeTruthy();
    expect(summary.getByText("10 chips in your purse from the start")).toBeTruthy();
    expect(summary.getByText("Shop odds: 20% rare, 5% legendary")).toBeTruthy();
    fireEvent.click(summary.getByRole("button", { name: "Start round 3" }));
    expect(api.act).toHaveBeenLastCalledWith({ type: "advance" });
  });
});

describe("replaying the hand", () => {
  it("opens from the result and steps through the hand's moves in words", () => {
    feltSize();
    const room = dealt();
    // A few real moves, played by the computer, so the log has a hand to replay.
    for (const p of room.state.players) p.isHuman = false;
    const played = autoPlayHand(room.state, createRng(4));
    room.state = played.state;
    const view = tableView(room);
    render(<TableTop api={fakeApi(view)} view={view} sound={sound} />);
    fireEvent.click(screen.getByRole("button", { name: "Replay hand" }));
    const replay = screen.getByRole("dialog", { name: `Replay of hand ${view.handNumber}` });
    expect(within(replay).getByText("The hand as dealt, before the first discard.")).toBeTruthy();
    fireEvent.click(within(replay).getByRole("button", { name: "Next move" }));
    expect(within(replay).getByRole("heading", { level: 2 }).textContent).toMatch(/ threw .+\.$/);
    fireEvent.click(within(replay).getByRole("button", { name: "Last move" }));
    expect(within(replay).getByRole("heading", { level: 2 }).textContent).toMatch(/won on|drew the winning tile|threw/);
    fireEvent.click(within(replay).getByRole("button", { name: "Back to the result" }));
    expect(screen.getByRole("dialog", { name: "Hand result" })).toBeTruthy();
  });
});
