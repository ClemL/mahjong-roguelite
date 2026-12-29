import { type Page, expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, PHONE_PORTRAIT, expectNoSidewaysScroll, finish, gather, startRun } from "./helpers";

/**
 * Show this device its table with round 1 just cleared. Playing a round out
 * takes minutes, and what is checked here is what fits on the screen; buying is
 * tested against the store in `src/server`.
 */
async function clearRound(page: Page, change: Record<string, unknown> = {}): Promise<{ bought: string[] }> {
  const bought: string[] = [];
  const opened = Date.now();
  let real: Record<string, unknown> & { run: Record<string, unknown>; version: number } | null = null;
  const view = () => ({
    ...real!,
    // Ahead of what the server has, and again after each purchase, so the page takes it as news.
    version: real!.version + 1000 + bought.length,
    phase: "gameOver",
    run: {
      ...real!.run,
      status: "cleared",
      purse: 138 - 40 * bought.length,
      // The perk it was started on is up to the deal, and the Haggler would have its own prices.
      charm: "reach",
      terms: { chips: 0, luck: 0, offers: 0, discount: 0 },
      offers: ["redDragon", "kong", "dots"],
      upgrades: [...bought],
      // Two exchanges, one of them about somebody rebuilt, four lines into the talk already.
      parlor: { talk: [0, 41, 1], rebuilt: { tiger: "furnace" }, openFor: 12_000 + Date.now() - opened },
      ...change,
    },
  });
  await page.route("**/api/runs/state*", async (route) => {
    if (!real) {
      const url = new URL(route.request().url());
      url.search = "";
      real = await (await route.fetch({ url: url.href })).json();
    }
    await route.fulfill({ json: view() });
  });
  await page.route(/\/api\/runs\/(action|control)$/, async (route) => {
    const sent = route.request().postDataJSON() as Record<string, { type: string; upgrade?: string }>;
    const { type, upgrade } = sent.action ?? sent.command;
    if (type === "buy") bought.push(upgrade!);
    await route.fulfill({ json: view() });
  });
  return { bought };
}

for (const [held, phone] of [["sideways", PHONE_LANDSCAPE], ["upright", PHONE_PORTRAIT]] as const) {
  test(`the shop opens on both screens with everything for sale in view, the phone held ${held}`, async ({ browser }) => {
    const { table, kris } = await gather(browser, { phone });
    await startRun(table.page, kris.page);
    for (const { page } of [table, kris]) {
      const { bought } = await clearRound(page);
      const shop = page.getByRole("region", { name: "Shop" });
      await expect(shop).toBeVisible();
      await expect(shop.getByRole("status")).toHaveText("138 chips to spend");
      // Anything for sale that has to be scrolled to is missed, with the way to the next round right there.
      for (const offer of await shop.getByRole("button").all()) await expect(offer).toBeInViewport({ ratio: 0.9 });
      await expectNoSidewaysScroll(page);

      await shop.getByRole("button", { name: "Buy Red Lantern for 40 chips" }).click();
      await expect(shop.getByText("✓ Bought")).toHaveCount(1);
      expect(bought).toEqual(["redDragon"]);
      await shop.getByRole("button", { name: "Buy Fourth Wheel for 40 chips" }).click();
      await expect(shop.getByRole("status")).toHaveText("58 chips to spend");
      await expect(shop.getByRole("button", { name: /Buy Loose Change for 110 chips, 52 more/ })).toBeDisabled();
      // The parlor talks beside it, on the screen without scrolling, and goes on by itself.
      const parlor = page.getByRole("log", { name: /Around the parlor/ });
      await expect(parlor).toBeInViewport({ ratio: 0.95 });
      await expect(parlor.getByText("She has been promoted to lieutenant.")).toBeInViewport({ timeout: 20_000 });
      expect(await parlor.locator('.portrait--pixel[data-sign="tiger"]').first().evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("/pixel/furnace/tiger.png");
      await expectNoSidewaysScroll(page);
      if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-${held}-${page === kris.page ? "phone" : "tablet"}.png` });
    }
    await finish(table, kris);
  });
}

test("the fullest shop a player can unlock fits both screens, rare ones named", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  for (const { page } of [table, kris]) {
    await clearRound(page, {
      purse: 270,
      // Four with every achievement, and the Keen Eye's.
      offers: ["ladder", "oneSuit", "pearl", "dragons", "chairs"],
      terms: { chips: 170, luck: 6, offers: 2, discount: 10 },
    });
    const shop = page.getByRole("region", { name: "Shop" });
    await expect(shop.getByRole("button")).toHaveCount(5);
    for (const offer of await shop.getByRole("button").all()) await expect(offer).toBeInViewport({ ratio: 0.9 });
    await expect(shop.getByText("Legendary")).toBeVisible();
    await expect(shop.getByRole("button", { name: "Buy Dragon’s Pearl for 135 chips" })).toBeEnabled();
    await expectNoSidewaysScroll(page);
    // The tablet fades it in.
    if (process.env.SHOP_SHOTS) await page.waitForTimeout(1500);
    if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-full-${page === kris.page ? "phone" : "tablet"}.png` });
  }
  await finish(table, kris);
});

test("offers that help with an objective say which, and still fit both screens", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  const met = (kind: string, target: number, title: string) => ({ kind, target, title, status: "met", progress: "done", by: kind === "honors" ? ["shrine"] : [] });
  for (const { page } of [table, kris]) {
    await clearRound(page, {
      objectives: [met("honors", 1, "Make a pung or kong of Winds or Dragons"), met("claims", 3, "Make 3 sets"), met("pungs", 1, "Make a pung or kong"), met("chips", 120, "Reach 120 chips")],
      offers: ["heavyHand", "abacus", "grace"],
      upgrades: ["shrine"],
    });
    const shop = page.getByRole("region", { name: "Shop" });
    await expect(shop.getByText("Helps with: claim 3 sets, claim a pung or kong")).toBeInViewport({ ratio: 0.9 });
    for (const offer of await shop.getByRole("button").all()) await expect(offer).toBeInViewport({ ratio: 0.9 });
    await expect(page.locator(".objective__by").first()).toContainText("Family Shrine");
    await expectNoSidewaysScroll(page);
    if (process.env.SHOP_SHOTS) await page.waitForTimeout(1500);
    if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-helps-${page === kris.page ? "phone" : "tablet"}.png` });
  }
  await finish(table, kris);
});

test("a player with chips to start with shops before round 1, then plays it", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  const opened = Date.now();
  // Earning the chips takes runs, so the run each screen is told of is one that has them; what is sent back is real.
  for (const { page } of [table, kris])
    await page.route("**/api/runs/state*", async (route) => {
      const url = new URL(route.request().url());
      url.search = "";
      const real = await (await route.fetch({ url: url.href })).json();
      if (!real.run) return route.fulfill({ json: real });
      const run = {
        ...real.run,
        status: "opening",
        // Chosen already: until then the perks have the shop's place on the phone.
        charm: "reach",
        purse: 170,
        offers: ["redDragon", "oneSuit", "pearl", "kong"],
        terms: { chips: 170, luck: 4, offers: 1, discount: 10 },
        parlor: { talk: [0, 1, 2], rebuilt: {}, openFor: 12_000 + Date.now() - opened },
      };
      await route.fulfill({ json: { ...real, started: false, version: real.version + 1000, run } });
    });
  await table.page.getByRole("button", { name: "Start the run" }).click();
  // The answer to the press shows the real table; from here each screen hears of the shop.
  for (const { page } of [table, kris]) await page.reload();
  for (const { page } of [table, kris]) {
    await expect(page.getByRole("heading", { name: "Before round 1" })).toBeVisible();
    const shop = page.getByRole("region", { name: "Shop" });
    await expect(shop.getByRole("status")).toHaveText("170 chips to spend");
    for (const offer of await shop.getByRole("button").all()) await expect(offer).toBeInViewport({ ratio: 0.9 });
    await expect(page.getByRole("button", { name: "Start round 1" })).toBeInViewport({ ratio: 0.9 });
    await expect(page.getByRole("log", { name: /Around the parlor/ })).toBeInViewport({ ratio: 0.8 });
    await expectNoSidewaysScroll(page);
    if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-opening-${page === kris.page ? "phone" : "tablet"}.png` });
  }
  await finish(table, kris);
});
