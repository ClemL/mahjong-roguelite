import { type Page, expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, TABLET, fingerDrag, finish, gather, open, scan, startRun } from "./helpers";

/** How close the controller's tiles and buttons come to each edge of the glass. */
function clearance(page: Page) {
  return page.evaluate(() => {
    const near = { left: Infinity, top: Infinity, right: Infinity, bottom: Infinity };
    for (const el of document.querySelectorAll(".phone__hand .tile, .phone__bar button, .phone__controls button")) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      near.left = Math.min(near.left, r.left);
      near.top = Math.min(near.top, r.top);
      near.right = Math.min(near.right, innerWidth - r.right);
      near.bottom = Math.min(near.bottom, innerHeight - r.bottom);
    }
    const tile = document.querySelector(".phone__hand .tile")!.getBoundingClientRect();
    return { ...near, tile: Math.min(tile.width, tile.height) };
  });
}

// A short phone, as an iPhone is in Safari with its bars showing: the badges
// run well past the bottom of the screen. Then the same phone held upright, its
// page turned on its side.
for (const turned of [false, true]) {
  test(`objectives and achievements scroll under a finger and swipe away, held ${turned ? "upright" : "sideways"}`, async ({
    browser,
  }) => {
    const phone = turned ? { width: 340, height: 667 } : { width: 667, height: 340 };
    const { table, kris } = await gather(browser, { phone });
    await startRun(table.page, kris.page);
    const page = kris.page;
    await page.getByRole("button", { name: /^Show objectives/ }).tap();
    const summary = page.getByRole("region", { name: "Objectives, chips and achievements" });
    await expect(summary).toBeVisible();
    const room = await summary.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(room, "the sheet is longer than the screen").toBeGreaterThan(40);

    // A finger drawn up the page — across the glass, when the page is turned —
    // scrolls the sheet, and does not take it for a swipe.
    const box = (await summary.boundingBox())!;
    const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const up = (by: number) => (turned ? { x: mid.x + by, y: mid.y } : { x: mid.x, y: mid.y - by });
    await fingerDrag(page, up(-60), up(60));
    await expect.poll(() => summary.evaluate((el) => el.scrollTop)).toBeGreaterThan(40);
    await expect(summary).toBeVisible();

    // Sideways across it, the other way, still goes back a screen.
    const back = (by: number) => (turned ? { x: mid.x, y: mid.y - by } : { x: mid.x - by, y: mid.y });
    await fingerDrag(page, back(-110), back(110));
    await expect(summary).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Everyone's discards" })).toBeVisible();
    await finish(table, kris);
  });
}

for (const turned of [false, true]) {
  test(`zoomed out, the controller keeps clear of every edge at once, held ${turned ? "upright" : "sideways"}`, async ({ browser }) => {
    const phone = turned ? { width: 390, height: 844 } : { width: 844, height: 390 };
    const { table, kris } = await gather(browser, { phone });
    await startRun(table.page, kris.page);
    const full = await clearance(kris.page);
    await kris.page.getByRole("button", { name: "Settings" }).first().tap();
    const zoom = kris.page.getByRole("group", { name: "Zoom out" });
    await zoom.getByRole("button", { name: "10%" }).tap();
    await expect(zoom.getByRole("button", { name: "10%" })).toHaveAttribute("aria-pressed", "true");
    await kris.page.keyboard.press("Escape");
    await expect(kris.page.locator(".drawer")).toHaveCount(0);

    // A tenth off each side: half of it as a margin on either edge, and the
    // tiles a little smaller to fit.
    const out = await clearance(kris.page);
    expect(Math.min(out.left, out.right)).toBeGreaterThanOrEqual(0.05 * phone.width);
    expect(Math.min(out.top, out.bottom)).toBeGreaterThanOrEqual(0.05 * phone.height);
    expect(out.tile).toBeLessThan(full.tile);
    expect(await kris.page.evaluate(() => localStorage.getItem("hk-mahjong.zoom-out"))).toBe("10");
    await finish(table, kris);
  });
}

test("the name box is never small enough for Safari to zoom into as it is tapped", async ({ browser }) => {
  // A zoom it would keep once the controller opened.
  const table = await open(browser, TABLET);
  await table.page.goto("/table");
  const phone = await open(browser, PHONE_LANDSCAPE, { touch: true });
  await phone.page.goto(await scan(table.page));
  const size = await phone.page.getByLabel("Your name").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
  await finish(table, phone);
});
