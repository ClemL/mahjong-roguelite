import { type FrameLocator, type Page, expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, PHONE_PORTRAIT, expectNoSidewaysScroll, finish, gather, open, startRun } from "./helpers";

const shots = process.env.GEM_SHOTS;

for (const [held, phone] of [["sideways", PHONE_LANDSCAPE], ["upright", PHONE_PORTRAIT]] as const) {
  test(`a perk is chosen before round 1, from either screen, the phone held ${held}`, async ({ browser }) => {
    const { table, kris } = await gather(browser, { phone });
    await table.page.getByRole("button", { name: "Start the run" }).click();
    for (const { page } of [table, kris]) {
      const perks = page.getByRole("region", { name: "Choose a perk" });
      await expect(perks.getByRole("button")).toHaveCount(3);
      for (const perk of await perks.getByRole("button").all()) await expect(perk).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole("button", { name: "Choose a perk to start" })).toBeDisabled();
      await expect(page.getByRole("button", { name: "Choose a perk to start" })).toBeInViewport({ ratio: 1 });
      await expectNoSidewaysScroll(page);
      if (shots) await page.screenshot({ path: `${shots}-perks-${held}-${page === kris.page ? "phone" : "tablet"}.png` });
    }
    const name = await kris.page.locator(".charm").nth(1).getAttribute("class");
    expect(name).toBe("charm");
    await kris.page.locator(".charm").nth(1).tap();
    // The tablet hears of it, and may think again.
    await expect(table.page.locator('.charm[aria-pressed="true"]')).toHaveCount(1);
    await table.page.locator(".charm").nth(2).click();
    await expect(kris.page.locator(".charm").nth(2)).toHaveAttribute("aria-pressed", "true");
    await kris.page.getByRole("button", { name: "Start round 1" }).tap();
    await expect(table.page.locator(".tabletop")).toBeVisible();
    await expect(kris.page.locator(".phone__bar").getByTitle(/turns an opponent’s win away/)).toBeVisible();
    await finish(table, kris);
  });
}

/** Show these pages an opponent about to win on the player's tile. What it takes to get there is up to the deal. */
async function threaten(page: Page, change: (real: Record<string, unknown>) => Record<string, unknown>): Promise<unknown[]> {
  const sent: unknown[] = [];
  await page.route("**/api/runs/state*", async (route) => {
    const url = new URL(route.request().url());
    url.search = "";
    const real = await (await route.fetch({ url: url.href })).json();
    await route.fulfill({ json: { ...real, version: real.version + 1000, ...change(real) } });
  });
  await page.route("**/api/runs/action", async (route) => {
    const { action } = route.request().postDataJSON() as { action: { type: string } };
    if (action.type !== "threat" && action.type !== "trade") return route.fallback();
    sent.push(action);
    await route.fulfill({ status: 409, json: { error: "Not now" } });
  });
  return sent;
}

const tile = (code: string, n: number) => ({ id: `t${code}${n}`, code });

const aboutToWin = () => ({
  phase: "claiming",
  turn: 0,
  claim: null,
  lastDiscard: { tile: tile("p5", 9), from: 0 },
  lastPlayed: { tile: tile("p5", 9), from: 0 },
  awaitingClaimSeats: [0],
  threat: { seat: 2, faan: 4, tile: "p5", from: 0, robbing: false, cost: 16 },
});

const ONSHOW = [
  { type: "chow", tiles: ["s2", "s3", "s4"] },
  { type: "pung", tiles: ["dr", "dr", "dr"] },
  { type: "kong", tiles: ["m9", "m9", "m9", "m9"] },
].map(({ type, tiles }, i) => ({ type, concealed: false, claimedFrom: 3, tiles: tiles.map((c, n) => tile(c, 30 + 10 * i + n)) }));

const mayTrade = () => ({
  phase: "action",
  turn: 0,
  claim: null,
  threat: null,
  lastDiscard: null,
  drawnTileId: null,
  actions: { canDiscard: true, kongs: [], canWin: false, winScore: null },
  charmMoves: { trades: [1, 2, 3].flatMap((seat) => ONSHOW.map((meld, index) => ({ seat, index, meld }))), redraw: false },
});

async function bothChoicesFit(page: Page, phone: Page | FrameLocator, name: string, sent: unknown[]): Promise<void> {
  const spend = phone.getByRole("button", { name: /Turn it away/ });
  await expect(phone.locator(".phone__prompt")).toContainText(/is about to win 4 faan on your 5 .*Dots?/);
  for (const button of [spend, phone.getByRole("button", { name: /Let it win/ })]) await expect(button).toBeInViewport({ ratio: 1 });
  await expect(phone.locator(".phone__prompt")).toBeInViewport({ ratio: 1 });
  await expect(phone.getByText("You pay 16")).toBeVisible();
  if (shots) await page.waitForTimeout(1200);
  if (shots) await page.screenshot({ path: `${shots}-threat-${name}.png` });
  await spend.click();
  await expect.poll(() => sent).toEqual([{ type: "threat", dismiss: true }]);
}

for (const [held, phone] of [["sideways", PHONE_LANDSCAPE], ["upright", PHONE_PORTRAIT]] as const) {
  test(`an opponent's win waits for an answer, with both of them in view, the phone held ${held}`, async ({ browser }) => {
    const { table, kris } = await gather(browser, { phone });
    await startRun(table.page, kris.page);
    const sent = await threaten(kris.page, aboutToWin);
    await threaten(table.page, aboutToWin);
    await bothChoicesFit(kris.page, kris.page, held, sent);
    await expectNoSidewaysScroll(kris.page);
    const notice = table.page.locator(".felt__threat");
    await expect(notice).toContainText("on your phone");
    await expect(notice).toBeInViewport({ ratio: 1 });
    // It does not lie over the tile it is about, once that has landed.
    await expect
      .poll(async () => {
        const [box, tileBox] = await Promise.all([notice.boundingBox(), table.page.locator(".console .tile").first().boundingBox()]);
        return box!.y - (tileBox!.y + tileBox!.height);
      })
      .toBeGreaterThanOrEqual(0);
    if (shots) await table.page.screenshot({ path: `${shots}-threat-tablet.png` });
    // The refusals are the test's own.
    for (const { page } of [table, kris]) await page.unrouteAll({ behavior: "wait" });
    await table.context.close();
    await kris.context.close();
  });
}

test("a dozen sets to swap a chow for stay in one row, clear of the hand", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  const sent = await threaten(kris.page, mayTrade);
  const sets = kris.page.getByRole("group", { name: /Swap your chow/ });
  await expect(sets.getByRole("button")).toHaveCount(9);
  await expect(sets).toBeInViewport({ ratio: 1 });
  await expect(kris.page.locator(".phone__hand")).toBeInViewport({ ratio: 1 });
  // The row starts at its beginning, or the first of them could never be slid to.
  await expect(sets.getByRole("button").first()).toBeInViewport({ ratio: 0.99 });
  await expectNoSidewaysScroll(kris.page);
  if (shots) await kris.page.waitForTimeout(1200);
  if (shots) await kris.page.screenshot({ path: `${shots}-trades.png` });
  await sets.getByRole("button", { name: /kong/ }).last().tap();
  await expect.poll(() => sent).toEqual([{ type: "trade", seat: 3, index: 2 }]);
  await kris.page.unrouteAll({ behavior: "wait" });
  await table.context.close();
  await kris.context.close();
});

for (const viewport of [{ width: 930, height: 760 }, { width: 864, height: 930 }]) {
  test(`the perks and an opponent's win fit the hand's half of one screen, ${viewport.width} wide`, async ({ browser }) => {
    const { page, context } = await open(browser, viewport, { touch: true });
    await page.goto("/solo");
    await page.getByRole("button", { name: "Set up the table" }).tap();
    const table = page.frameLocator('iframe[title="The table"]');
    const hand = page.frameLocator('iframe[title="Your hand"]');
    await hand.getByRole("button", { name: "Start the run" }).tap();
    for (const perk of await hand.locator(".charm").all()) await expect(perk).toBeInViewport({ ratio: 1 });
    await expect(hand.locator(".charm")).toHaveCount(3);
    await expect(table.locator(".charm")).toHaveCount(0);
    if (shots) await page.screenshot({ path: `${shots}-perks-solo-${viewport.width}.png` });
    await hand.locator(".charm").first().tap();
    await hand.getByRole("button", { name: "Start round 1" }).tap();
    await expect(table.locator(".tabletop")).toBeVisible();
    const sent = await threaten(page, aboutToWin);
    await bothChoicesFit(page, hand, `solo-${viewport.width}`, sent);
    // Said once, where it is answered.
    await expect(table.locator(".felt__threat")).toHaveCount(0);
    await page.unrouteAll({ behavior: "wait" });
    await context.close();
  });
}

test("with every objective met the rest of the round is offered, and a knocked-out player is marked", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  const met = [
    { kind: "winHands", target: 1, title: "Win a hand", progress: "1 of 1", status: "met" },
    { kind: "claims", target: 2, title: "Make 2 sets from discards or kongs", progress: "2 of 2", status: "met" },
    { kind: "honors", target: 1, title: "Make a pung or kong of Winds or Dragons", progress: "1 of 1", status: "met" },
  ];
  const sofar = (real: Record<string, unknown>) => ({
    run: { ...(real.run as object), objectives: met },
    players: (real.players as object[]).map((p, i) => (i === 2 ? { ...p, out: true, hand: [], handCount: 0, melds: [], flowers: [] } : p)),
  });
  for (const { page } of [table, kris]) await threaten(page, sofar);
  const rack = table.page.locator('.rack[data-seat="2"]');
  await expect(rack.getByText("Out", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(rack).toHaveAttribute("aria-label", /knocked out of this hand/);
  await expect(table.page.getByText("the rest of the round is yours").first()).toBeInViewport({ ratio: 1 });
  await expectNoSidewaysScroll(table.page);
  if (shots) await table.page.waitForTimeout(1500);
  if (shots) await table.page.screenshot({ path: `${shots}-out-tablet.png` });
  if (shots) await kris.page.screenshot({ path: `${shots}-out-phone.png` });

  // The hand is over: both screens say what is left, and offer to take it.
  for (const { page } of [table, kris]) {
    await page.unrouteAll({ behavior: "wait" });
    await threaten(page, (real) => ({
      ...sofar(real),
      phase: "handOver",
      result: { type: "washout", winner: null, from: null, score: null, payments: [0, 0, 0, 0], dealerKeeps: false },
    }));
    await expect(page.getByText("the last 3 hands are yours at 3 faan: +72 chips").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Win the rest" }).first()).toBeInViewport({ ratio: 1 });
    await expectNoSidewaysScroll(page);
    if (shots) await page.waitForTimeout(1200);
    if (shots) await page.screenshot({ path: `${shots}-rest-${page === kris.page ? "phone" : "tablet"}.png` });
  }
  for (const { page } of [table, kris]) await page.unrouteAll({ behavior: "wait" });
  await table.context.close();
  await kris.context.close();
});
