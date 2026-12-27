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
      await expect(shop.getByRole("button", { name: /Buy Loose Change for 80 chips, 22 more/ })).toBeDisabled();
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
      offers: ["redDragon", "oneSuit", "pearl", "dragons"],
      perks: { chips: 170, luck: 4, offers: 1, discount: 10 },
    });
    const shop = page.getByRole("region", { name: "Shop" });
    await expect(shop.getByRole("button")).toHaveCount(4);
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
