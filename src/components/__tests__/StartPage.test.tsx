// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StartPage } from "../StartPage";
import { SEAT_HANDLE, TABLE_HANDLE } from "@/hooks/device";
import { SOLO_TABLE } from "@/hooks/oneScreen";

// The film pulls in a canvas renderer jsdom cannot run; only the button matters here.
vi.mock("../FilmPlayer", () => ({ FilmDialog: () => null }));
// The footer fetches the changelog.
vi.mock("../BuildFooter", () => ({ BuildFooter: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

const href = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");

describe("StartPage", () => {
  it("offers a phone one way in, the table, since it comes in by scanning its code", () => {
    vi.stubGlobal("innerHeight", 390);
    render(<StartPage />);
    expect(href(/^Be the table on this screen$/)).toBe("/table");
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/table"]);
    expect(screen.getByText(/scan the code it shows with your phone/)).toBeTruthy();
  });

  it("offers a screen with room for both halves to be the table and the hand, and goes back to that run", () => {
    const first = render(<StartPage />);
    expect(href(/^Play on this screen alone$/)).toBe("/solo");
    first.unmount();
    window.localStorage.setItem(SOLO_TABLE, "sealed");
    render(<StartPage />);
    expect(href(/^Go back to your run on this screen$/)).toBe("/solo");
    // That run is neither the table nor the hand this device may also be.
    expect(screen.queryByRole("link", { name: /^Go back to your (table|hand)$/ })).toBeNull();
  });

  it("takes a device back to the table or the hand it was holding", () => {
    window.localStorage.setItem(SEAT_HANDLE, "sealed");
    const phone = render(<StartPage />);
    expect(href(/^Go back to your hand$/)).toBe("/play");
    phone.unmount();

    window.localStorage.clear();
    window.localStorage.setItem(TABLE_HANDLE, "sealed");
    render(<StartPage />);
    expect(href(/^Go back to your table$/)).toBe("/table");
    // Or starts over: the old table is forgotten on the way.
    const fresh = screen.getByRole("link", { name: "Set up a new table" });
    fresh.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(fresh);
    expect(window.localStorage.getItem(TABLE_HANDLE)).toBeNull();
  });

  it("opens a tablet on the look, a phone on its layout, and then whichever tab was open last", () => {
    const { unmount } = render(<StartPage />);
    expect(screen.getByRole("tab", { name: "Table & tiles" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("Tile faces");
    unmount();

    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-height: 560px") }));
    const phone = render(<StartPage />);
    expect(screen.getByRole("tab", { name: "This phone" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(within(screen.getByRole("group", { name: "Phone layout" })).getByRole("button", { name: /Shelves/ }));
    expect(window.localStorage.getItem("hk-mahjong.phone-layout")).toBe("shelves");

    // The arrow keys walk the tabs, and the one left open is the one that opens next time.
    fireEvent.keyDown(screen.getByRole("tab", { name: "This phone" }), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Table & tiles" }).getAttribute("aria-selected")).toBe("true");
    phone.unmount();
    render(<StartPage />);
    expect(screen.getByRole("tab", { name: "Table & tiles" }).getAttribute("aria-selected")).toBe("true");
  });

  it("sets the look from swatches, each named and marked when chosen", () => {
    render(<StartPage />);
    const themes = screen.getByRole("group", { name: "Table color" });
    fireEvent.click(within(themes).getByRole("button", { name: "Midnight" }));
    expect(document.documentElement.dataset.theme).toBe("midnight");
    expect(within(themes).getByRole("button", { name: "Midnight" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(within(screen.getByRole("group", { name: "Tile backs" })).getByRole("button", { name: "Crimson" }));
    expect(document.documentElement.dataset.backs).toBe("crimson");
    expect(screen.getByRole("img", { name: /^Preview of the Midnight table/ })).toBeTruthy();
  });
});
