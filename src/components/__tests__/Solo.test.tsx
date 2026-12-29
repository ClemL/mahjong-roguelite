// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PhoneView } from "../PhoneView";
import type { UpgradeId } from "@/game/upgrades";
import { pondTile } from "../pond";
import { NAMES, dealt, fakeApi, phoneView, sound } from "./fixtures";

const held = (width: number, height: number) => {
  vi.stubGlobal("innerWidth", width);
  vi.stubGlobal("innerHeight", height);
  act(() => void window.dispatchEvent(new Event("resize")));
};

function sitDown() {
  const view = phoneView(dealt());
  const api = fakeApi(view);
  return { view, api, ...render(<PhoneView api={api} view={view} sound={sound} solo />) };
}

describe("the table and the hand on one screen", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    held(864, 930);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("seats the three opponents round a hand that is face up, with the objectives between", () => {
    const { container, view } = sitDown();
    for (const name of NAMES.slice(1)) expect(screen.getByRole("region", { name: new RegExp(`${name}, 13 tiles in hand`) })).toBeTruthy();
    expect(container.querySelectorAll(".phone__hand .tile")).toHaveLength(14);
    expect(container.querySelectorAll(".solo-info .objective")).toHaveLength(3);
    expect(screen.getByText(`${view.wallCount} left in the wall`)).toBeTruthy();
  });

  it("keeps the tile picked up when the phone is folded, and opened again, in the middle of a turn", () => {
    const { container, api, view } = sitDown();
    const tile = container.querySelector<HTMLElement>(".phone__hand .tile")!;
    fireEvent.click(tile);
    const discard = () => within(container.querySelector<HTMLElement>(".solo-coach")!).getByRole("button", { name: "Discard" });
    expect(discard()).toBeTruthy();
    held(946, 425);
    expect(container.querySelector(".phone--strip")).toBeTruthy();
    expect(discard()).toBeTruthy();
    held(864, 930);
    expect(container.querySelector(".phone--open")).toBeTruthy();
    fireEvent.click(discard());
    expect(api.act).toHaveBeenCalledWith(expect.objectContaining({ type: "discard" }));
    expect(view.players[0].hand).toHaveLength(14);
  });

  it("pauses the table from its own menu, and offers nothing that needs a second device", () => {
    const { api } = sitDown();
    fireEvent.click(screen.getByRole("button", { name: /^Menu/ }));
    expect(screen.queryByRole("button", { name: "Change phone" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.queryByRole("group", { name: "Layout" })).toBeNull();
    expect(screen.getByRole("group", { name: "Computer speed" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(api.control).toHaveBeenCalledWith({ type: "pause" });
  });

  it("says nothing of what is in a hand that is turned down", () => {
    const { container } = sitDown();
    expect(container.querySelector(".solo-coach__under")!.textContent).toMatch(/from ready|left/);
    fireEvent.click(screen.getByRole("button", { name: /^Menu/ }));
    fireEvent.click(screen.getByRole("button", { name: "Hide hand" }));
    expect(container.querySelector(".solo-coach__under")).toBeNull();
  });
});

describe("the shop on one screen", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    // Opened out, the summary waits for the table to be measured, which nothing does here.
    held(946, 425);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  function shopping(change: object = {}) {
    const real = phoneView(dealt());
    const view = { ...real, phase: "gameOver" as const, run: { ...real.run!, status: "cleared" as const, purse: 90, offers: ["kong", "pearl"] as UpgradeId[], ...change } };
    const api = fakeApi(view);
    render(<PhoneView api={api} view={view} sound={sound} solo />);
    return api;
  }

  it("is the page a cleared round ends on, with the summary behind it, and buys", () => {
    const api = shopping();
    fireEvent.click(screen.getByRole("button", { name: "Buy Fourth Wheel for 40 chips" }));
    expect(api.act).toHaveBeenCalledWith({ type: "buy", upgrade: "kong" });
    expect(screen.getByRole("button", { name: /Buy Dragon’s Pearl for 150 chips, 60 more/ })).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", { name: "Round summary" }));
    expect(screen.queryByRole("region", { name: "Shop" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Go to the shop" }));
    expect(screen.getByRole("region", { name: "Shop" })).toBeTruthy();
  });

  it("waits for a run just won to be celebrated", () => {
    shopping({ round: 8 });
    expect(screen.queryByRole("region", { name: "Shop" })).toBeNull();
    expect(screen.getByRole("region", { name: "The run, won" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Go to the shop" })).toBeTruthy();
  });

  it("is nowhere once a run is over", () => {
    shopping({ status: "lost", offers: [] });
    expect(screen.queryByRole("region", { name: "Shop" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Go to the shop" })).toBeNull();
  });
});

describe("the size of a discard", () => {
  it("is the largest that fits them all, and never more than asked", () => {
    expect(pondTile(330, 200, 14, 50)).toBe(46);
    expect(pondTile(330, 200, 24, 50)).toBeLessThan(46);
    expect(pondTile(900, 900, 5, 50)).toBe(50);
  });
});
