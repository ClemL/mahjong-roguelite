import { type Page, expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, finish, open, settleHand } from "./helpers";

/** A OnePlus Open opened out: full screen upright, and lying down with the browser's bars. Then folded. */
const OPENED = [
  { name: "held upright, full screen", width: 864, height: 930 },
  { name: "lying down, in the browser", width: 930, height: 760 },
];
const FOLDED = { width: 425, height: 880 };
const shot = process.env.SOLO_SHOTS;

for (const { name, ...viewport } of OPENED) {
  test(`one opened-out phone is the table and the hand, ${name}`, async ({ browser }) => {
    const solo = await open(browser, viewport, { touch: true });
    const { page } = solo;
    await page.goto("/");
    await page.getByRole("link", { name: "Play on this screen alone" }).tap();
    await page.getByLabel("Your name").fill("Kris");
    await page.getByRole("button", { name: "Set up the table" }).tap();
    const table = page.frameLocator('iframe[title="The table"]');
    const hand = page.frameLocator('iframe[title="Your hand"]');
    await expect(table.getByRole("heading", { name: "Kris is seated" })).toBeVisible();
    // There is no second device to change to or to leave it for.
    await expect(table.getByRole("button", { name: "Change phone" })).toHaveCount(0);
    if (shot) await page.screenshot({ path: `${shot}-lobby-${viewport.width}.png` });
    await hand.getByRole("button", { name: "Start the run" }).tap();

    await expect(table.locator(".tabletop")).toBeVisible();
    await expect(hand.locator(".phone__hand")).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(shot ? 3000 : 0);
    if (shot) await page.screenshot({ path: `${shot}-story-${viewport.width}.png` });
    const deal = table.getByRole("button", { name: "Skip the deal" });
    if (await deal.isVisible().catch(() => false)) await deal.tap();
    await table.getByRole("button", { name: "Skip", exact: true }).tap();
    const [play] = page.frames().filter((f) => f.url().endsWith("/play"));
    await expect.poll(() => play.evaluate(() => document.querySelectorAll(".phone__hand .tile").length)).toBeGreaterThan(12);
    await page.waitForTimeout(1500);
    await expectNoSidewaysScroll(page);
    // Neither half is turned on its side or runs past its own edges.
    for (const frame of page.frames().slice(1)) {
      expect(await frame.evaluate(() => [document.documentElement.scrollWidth - innerWidth, innerWidth > innerHeight])).toEqual([0, true]);
    }

    // Nobody else is looking, so the hand is face up without being asked.
    await expect(hand.getByRole("button", { name: /^Hand hidden/ })).toHaveCount(0);
    await settleHand(play as unknown as Page);
    if (shot) await page.screenshot({ path: `${shot}-play-${viewport.width}.png` });
    // Tap a tile, then throw it: it is on the table above.
    // In the player's pond, or, if a computer seat took it, the space it left there.
    const thrown = table.locator('.discards[data-seat="0"]').locator(".discards__pick, .discards__gap");
    await expect(thrown).toHaveCount(0);
    await hand.locator(".phone__hand .tile").first().tap();
    if (shot) await page.screenshot({ path: `${shot}-armed-${viewport.width}.png` });
    await hand.locator(".phone__controls").getByRole("button", { name: /^Discard/ }).tap();
    await expect(thrown.first()).toBeVisible();
    await page.waitForTimeout(shot ? 9000 : 0);
    if (shot) await page.screenshot({ path: `${shot}-later-${viewport.width}.png` });

    // Folded, it says so and keeps the hand; opened again, everything is where it was.
    await page.setViewportSize(FOLDED);
    await expect(page.getByText("Open the phone out")).toBeVisible();
    await page.setViewportSize(viewport);
    await expect(page.getByText("Open the phone out")).toHaveCount(0);
    await expect(hand.locator(".phone__hand")).toBeInViewport({ ratio: 1 });

    // Coming back finds the same run.
    await page.goto("/");
    await page.getByRole("link", { name: "Go back to your run on this screen" }).tap();
    await expect(hand.locator(".phone__hand")).toBeVisible();
    await expect(table.locator(".tabletop")).toBeVisible();
    await finish(solo);
  });
}

test("the shop is in the hand's half only, and a table that has ended goes back to setting one up", async ({ browser }) => {
  const solo = await open(browser, { width: 930, height: 760 }, { touch: true });
  const { page } = solo;
  await page.goto("/solo");
  await page.getByRole("button", { name: "Set up the table" }).tap();
  const table = page.frameLocator('iframe[title="The table"]');
  const hand = page.frameLocator('iframe[title="Your hand"]');
  await hand.getByRole("button", { name: "Start the run" }).tap();
  await expect(table.locator(".tabletop")).toBeVisible();
  // Playing a round out takes minutes: both halves are shown the table with it just cleared.
  await page.route("**/api/runs/state*", async (route) => {
    const url = new URL(route.request().url());
    url.search = "";
    const real = await (await route.fetch({ url: url.href })).json();
    const parlor = { talk: [0, 41, 1], rebuilt: {}, openFor: 12_000 };
    const run = { ...real.run, status: "cleared", purse: 138, offers: ["redDragon", "kong", "dots", "dragons"], upgrades: [], parlor };
    await route.fulfill({ json: { ...real, version: real.version + 1000, phase: "gameOver", run } });
  });
  const shop = hand.getByRole("region", { name: "Shop" });
  await expect(shop.getByRole("button")).toHaveCount(4);
  for (const offer of await shop.getByRole("button").all()) await expect(offer).toBeInViewport({ ratio: 0.9 });
  await expect(hand.getByRole("button", { name: "Start round 2" })).toBeInViewport({ ratio: 1 });
  await expect(table.getByRole("dialog", { name: "Round summary" })).toBeVisible();
  await expect(table.getByRole("region", { name: "Shop" })).toHaveCount(0);
  await expect(table.getByRole("button", { name: "Start round 2" })).toHaveCount(0);
  if (shot) await page.waitForTimeout(6000);
  if (shot) await page.screenshot({ path: `${shot}-shop-930.png` });

  await page.unrouteAll({ behavior: "wait" });
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.endsWith(".solo")) localStorage.setItem(key, "worn out");
  });
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Set up the table" })).toBeEnabled();
  await solo.context.close();
});

test("the screen is shared out as chosen, with every claim whole in the smallest hand", async ({ browser }) => {
  const solo = await open(browser, { width: 930, height: 760 }, { touch: true });
  const { page } = solo;
  await page.goto("/solo");
  await page.getByRole("button", { name: "Set up the table" }).tap();
  const table = page.frameLocator('iframe[title="The table"]');
  const hand = page.frameLocator('iframe[title="Your hand"]');
  await hand.getByRole("button", { name: "Start the run" }).tap();
  await expect(table.locator(".tabletop")).toBeVisible();
  // A discard with as many claims on it as there can be, and flowers and a set already out.
  await page.route("**/api/runs/state*", async (route) => {
    const url = new URL(route.request().url());
    url.search = "";
    const real = await (await route.fetch({ url: url.href })).json();
    const tile = (code: string, n: number) => ({ id: `t${code}${n}`, code });
    const thrown = tile("p5", 9);
    const pond = [...Array(12)].map((_, i) => tile(`m${(i % 9) + 1}`, 20 + i));
    const players = real.players.map((p: { flowers: unknown[] }, i: number) => ({ ...p, flowers: i ? p.flowers : [tile("f1", 1), tile("f2", 2)], discards: i === 3 ? [...pond, thrown] : pond }));
    const option = (type: string, codes: string[]) => ({ id: codes.join(), type, tileIds: [], codes });
    const options = [option("chow", ["p3", "p4", "p5"]), option("chow", ["p4", "p5", "p6"]), option("chow", ["p5", "p6", "p7"]), option("pung", ["p5", "p5", "p5"]), option("kong", ["p5", "p5", "p5", "p5"])];
    const last = { tile: thrown, from: 3 };
    await route.fulfill({
      json: { ...real, version: real.version + 1000, phase: "claiming", players, lastDiscard: last, lastPlayed: last, awaitingClaimSeats: [0], claim: real.players[0].hand.some((t: { code: string }) => t.code !== "back") ? { options, declared: [] } : null },
    });
  });
  const claims = hand.locator(".claims button");
  await expect(claims).toHaveCount(6);

  const discard = () => table.locator('.discards[data-seat="1"] .tile').first().evaluate((el) => (el as HTMLElement).offsetWidth);
  const widths: Record<string, number> = {};
  for (const [share, from] of [["Bigger table", hand], ["Bigger hand", table], ["Balanced", hand]] as const) {
    // Either half's settings change it.
    if (from === table) {
      await table.getByRole("button", { name: /^Table menu/ }).tap();
      await table.getByRole("button", { name: "Settings" }).tap();
      await table.getByRole("tab", { name: /^This tablet|^This screen/ }).tap();
    } else await hand.getByRole("button", { name: "Settings" }).tap();
    await from.getByRole("group", { name: "Share of the screen" }).getByRole("button", { name: share }).tap();
    await page.keyboard.press("Escape");
    await expect(from.getByRole("group", { name: "Share of the screen" })).toHaveCount(0);
    await page.waitForTimeout(500);
    widths[share] = await discard();
    if (shot) await page.screenshot({ path: `${shot}-share-${share.replace(" ", "-")}.png` });
    // Whole, and not cut off by the box they are in either.
    const cut = await claims.evaluateAll((els) => {
      const box = els[0].closest(".phone__controls")!.getBoundingClientRect();
      return els.map((el) => el.getBoundingClientRect()).filter((r) => r.top < box.top - 1 || r.bottom > box.bottom + 1).length;
    });
    expect(cut, `claims cut off with ${share}`).toBe(0);
  }
  if (shot) console.log(JSON.stringify(widths));
  expect(widths["Balanced"]).toBeGreaterThanOrEqual(30);
  expect(widths["Bigger table"]).toBeGreaterThan(widths["Balanced"]);
  expect(widths["Bigger hand"]).toBeLessThan(widths["Balanced"]);
  await page.unrouteAll({ behavior: "wait" });
  await solo.context.close();
});
