// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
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
    expect(within(screen.getByRole("tabpanel")).getByText(/Old Niu/)).toBeTruthy();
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
    const page = openAt("Upgrades", { run: { ...run, upgrades: ["pearl"], perks: { chips: 0, luck: 4, offers: 0, discount: 10 } } });
    expect(within(page).getByText("Dragon’s Pearl 龍珠").closest("li")!.textContent).toContain("✓ Yours");
    expect(within(page).getByText("Moon from the Sea 撈月").closest("li")!.textContent).toContain("135 chips");
    expect(within(page).getByText(/Odds and prices here are yours/)).toBeTruthy();
  });
});
