// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BuildFooter } from "../BuildFooter";
import { easternTime, formatChangelogEntry } from "../easternTime";

describe("changelog times", () => {
  it("shows a UTC stamp in US Eastern time, to the minute", () => {
    expect(formatChangelogEntry("2026-11-25T04:16:03Z - Text size")).toBe("Nov 24, 2026, 11:16 PM EST - Text size");
    expect(formatChangelogEntry("2026-07-04T16:16:00Z - Summer")).toBe("Jul 4, 2026, 12:16 PM EDT - Summer");
    expect(easternTime("2026-11-25T19:40:31.512Z")).toBe("Nov 25, 2026, 2:40 PM EST");
    expect(formatChangelogEntry("no stamp here")).toBe("no stamp here");
  });
});

describe("the build footer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the newest entry in Eastern time, links GitHub and Vercel, and lists every entry newest first", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("2026-11-20T12:00:00Z - First\n2026-11-25T04:16:03Z - Second\n")),
    );
    render(<BuildFooter />);
    const latest = await screen.findByRole("button", { name: "Nov 24, 2026, 11:16 PM EST - Second" });
    const footer = latest.closest("footer")!;
    expect(within(footer).getByRole("link", { name: "GitHub" }).getAttribute("href")).toBe("https://github.com/ClemL/mahjong");
    expect(within(footer).getByRole("link", { name: "Vercel" }).getAttribute("href")).toBe("https://vercel.com/clem21/clem-mahjong");
    fireEvent.click(latest);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Nov 24, 2026, 11:16 PM EST - Second",
      "Nov 20, 2026, 7:00 AM EST - First",
    ]);
  });
});
