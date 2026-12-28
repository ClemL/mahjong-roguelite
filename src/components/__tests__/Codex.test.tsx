// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULT_RULES } from "@/game/rules";
import { viewFor } from "@/game/room";
import { CodexButton } from "../Codex";
import { dealt } from "./fixtures";

const T0 = 1_000_000;
const openAt = (tab: string, props = {}) => {
  render(<CodexButton {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Codex" }));
  fireEvent.click(screen.getByRole("tab", { name: tab }));
  return screen.getByRole("tabpanel", { name: tab });
};

describe("the codex", () => {
  it("opens on the run, goes from page to page by the arrow keys, and closes", () => {
    render(<CodexButton />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Codex" }));
    expect(screen.getByRole("tabpanel", { name: "The run" }).textContent).toContain("eight rounds");
    fireEvent.keyDown(screen.getByRole("tab", { name: "The run" }), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Characters" }).getAttribute("aria-selected")).toBe("true");
    expect(within(screen.getByRole("tabpanel")).getAllByText("Not met yet")).toHaveLength(12);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("states the rules this table plays by", () => {
    const page = openAt("Rules", { config: { ...DEFAULT_RULES, minFaan: 3, sevenPairs: true, flowers: false } });
    expect(page.textContent).toContain("at least 3 faan");
    expect(page.textContent).toContain("Seven Pairs");
    expect(page.textContent).toContain("136 tiles");
  });

  it("marks what the run has bought, and prices the rest for this player", () => {
    const run = viewFor(dealt(1, T0), "player", T0).run!;
    const page = openAt("Upgrades", { run: { ...run, upgrades: ["pearl"], found: { met: [], bought: ["pearl", "moon"] }, terms: { chips: 0, luck: 4, offers: 0, discount: 10 } } });
    expect(within(page).getByText("Dragon’s Pearl 龍珠").closest("li")!.textContent).toContain("✓ Yours");
    expect(within(page).getByText("Moon from the Sea 撈月").closest("li")!.textContent).toContain("135 chips");
    expect(within(page).getByText(/Odds and prices here are yours/)).toBeTruthy();
    // The rest have a price and nothing else.
    expect(within(page).getByText(/^You have bought 2 of the/)).toBeTruthy();
    for (const item of within(page).getAllByText("Not bought yet")) expect(item.closest("li")!.textContent).toMatch(/^Not bought yet\d+ chips$/);
  });

  it("writes up only who has been met", () => {
    const page = openAt("Characters", { found: { met: ["ox", "rat"], bought: [] } });
    expect(within(page).getByText(/^You have met 2 of the 12\./)).toBeTruthy();
    expect(within(page).getByText(/^Old Niu/)).toBeTruthy();
    expect(within(page).getAllByText("Not met yet")).toHaveLength(10);
    expect(page.textContent).not.toContain("Marshal Hu");
  });

  it("says when a record could not be read, and when nobody is known to be playing", () => {
    const run = viewFor(dealt(1, T0), "player", T0).run!;
    expect(openAt("Characters", { run: { ...run, pastUnread: true } }).textContent).toContain("You have met 3 of the 12");
    expect(screen.getByRole("tabpanel").textContent).toContain("counts only this run");
    cleanup();
    expect(openAt("Characters").textContent).toContain("show once your run has started");
  });
});
