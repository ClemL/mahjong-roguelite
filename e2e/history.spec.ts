import { expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, PHONE_PORTRAIT, TABLET, expectNoSidewaysScroll, finish, gather, open, startRun } from "./helpers";

const DAY = 24 * 60 * 60 * 1000;

/** A record with one of everything: a win, a daily run tried twice, one still going, and one from before the page. */
function record() {
  const base = { endedAt: null, objectivesMet: 14, handsPlayed: 21, handsWon: 8, bestFaan: 5 };
  const now = Date.now();
  return [
    { ...base, id: "a", startedAt: now - 1000, outcome: "playing", roundsCleared: 1, round: 2, charm: "reach", upgrades: [] },
    { ...base, id: "b", startedAt: now - DAY, outcome: "lost", roundsCleared: 5, round: 6, daily: "2026-12-01", chips: 141, charm: "reach",
      upgrades: ["redDragon", "greenDragon", "shrine", "crossing", "dots"], missed: [{ kind: "honors", target: 2 }, { kind: "claims", target: 5 }] },
    { ...base, id: "c", startedAt: now - DAY - 1000, outcome: "abandoned", roundsCleared: 2, round: 3, daily: "2026-12-01", chips: 98, charm: null, upgrades: ["kong"] },
    { ...base, id: "d", startedAt: now - 5 * DAY, outcome: "won", roundsCleared: 8, round: 8, tier: 3, chips: 187, charm: "reach",
      upgrades: ["dots", "bamboo", "characters", "winds", "dragons", "abacus", "heavyHand", "goodName"] },
    { ...base, id: "e", startedAt: now - 9 * DAY, outcome: "lost", roundsCleared: 3, found: { met: [], bought: ["kong"] } },
  ];
}

for (const [held, viewport] of [["sideways", PHONE_LANDSCAPE], ["upright", PHONE_PORTRAIT], ["on a tablet", TABLET]] as const) {
  test(`every past run is listed with what it was, held ${held}`, async ({ browser }) => {
    const { context, page, errors } = await open(browser, viewport, {
      touch: true,
      stored: { "hk-mahjong.profile": "11111111-1111-4111-8111-111111111111" },
    });
    await page.route("**/api/progress/runs", (route) => route.fulfill({ json: { kept: true, runs: record() } }));
    await page.goto("/history");
    const cards = page.locator(".past-run");
    await expect(cards).toHaveCount(5);
    await expect(cards.nth(1)).toContainText("Best of 2 tries");
    await expect(cards.nth(1)).toContainText("Missed:");
    await expect(cards.nth(3)).toContainText("Dragon Gate");
    // No card may run out of its own side.
    for (const card of await cards.all()) expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expectNoSidewaysScroll(page);
    if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-past-${held.replace(/ /g, "-")}.png` });
    await cards.last().scrollIntoViewIfNeeded();
    await expect(cards.last()).toBeInViewport();
    await page.getByRole("button", { name: /^Daily/ }).click();
    await expect(cards).toHaveCount(2);
    await page.getByRole("link", { name: "Start page" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole("link", { name: "Run history" }).click();
    await expect(page).toHaveURL(/\/history$/);
    expect(errors).toEqual([]);
    await context.close();
  });
}

test("a run just started is on the page of the phone that plays it, and on no other device's", async ({ browser }) => {
  const { table, kris } = await gather(browser, { phone: PHONE_LANDSCAPE });
  await startRun(table.page, kris.page);
  await kris.page.goto("/history");
  await expect(kris.page.locator(".past-run")).toHaveCount(1);
  await expect(kris.page.locator(".past-run")).toContainText("Still going, in round 1.");
  await table.page.goto("/history");
  await expect(table.page.getByText("No runs on record on this device yet")).toBeVisible();
  await finish(table, kris);
});
