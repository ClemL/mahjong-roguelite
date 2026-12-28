import { type Browser, type Page, type Route, expect, test } from "@playwright/test";
import { type Device, PHONE_LANDSCAPE, PHONE_PORTRAIT, TABLET, expectNoSidewaysScroll, finish, gather, open, pressStart, startRun } from "./helpers";

/** Playing up to any of these takes a whole run, so the views are the test's own, made out of a real one. */
type View = Record<string, any>;

const shots = process.env.SHOP_SHOTS;
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}-${name}.png` });
};

/** Show this device something else from now on; what it presses is kept, and answered with the same. */
async function show(page: Page, change: (real: View) => View): Promise<{ sent: View[]; next: (change: (real: View) => View) => void }> {
  const sent: View[] = [];
  // One screen that is both asks twice, and each half is told of its own table.
  const real = new Map<string, View>();
  let step = 1;
  let now = change;
  const answer = (route: Route) => {
    const view = real.get(route.request().headers().authorization)!;
    return { ...view, ...now(view), version: view.version + 1000 * step };
  };
  await page.route("**/api/runs/state*", async (route) => {
    const who = route.request().headers().authorization;
    if (!real.has(who)) {
      const url = new URL(route.request().url());
      url.search = "";
      real.set(who, await (await route.fetch({ url: url.href })).json());
    }
    await route.fulfill({ json: answer(route) });
  });
  await page.route(/\/api\/runs\/(action|control)$/, async (route) => {
    const body = route.request().postDataJSON() as View;
    sent.push(body.action ?? body.command);
    await route.fulfill({ json: answer(route) });
  });
  return {
    sent,
    next: (to) => {
      now = to;
      step += 1;
    },
  };
}

const record = (round: number, bestFaan: number, cleared = true) => ({ round, cleared, hands: 5, wins: 2, bestFaan, chips: 120 + round, objectives: [] });

async function atTheTable(browser: Browser, phone = PHONE_LANDSCAPE, tablet = TABLET): Promise<{ table: Device; kris: Device }> {
  const { table, kris } = await gather(browser, { tablet, phone });
  await startRun(table.page, kris.page);
  return { table, kris };
}

test("somebody rebuilt changes on the felt, and the boss is let in with their rule", async ({ browser }) => {
  const { table, kris } = await atTheTable(browser);
  const page = table.page;
  const seat = (v: View, seated: View[]) => v.players.map((p: View, i: number) => (i ? { ...p, occupant: { ...p.occupant, form: undefined, ...seated[i - 1] } } : p));
  const at = (v: View, round: number, seated: View[], change: View = {}) => ({
    // Another round to the page, so it is dealt again.
    gameId: v.gameId + round,
    handNumber: 1,
    players: seat(v, seated),
    run: { ...v.run, round, chapter: { story: "throne", round, first: false, second: round === 8 }, ...change },
  });
  // Round 1 has nobody to change; it is what the screen is showing when a later one is dealt.
  const told = await show(page, (v) => at(v, 1, []));
  await expect(page.locator(".arrival")).toHaveCount(0);
  told.next((v) => at(v, 2, [{ sign: "snake" }, { sign: "horse", form: "furnace" }, { sign: "dog" }]));
  const changed = page.locator(".arrival");
  await expect(changed).toContainText("Upgrade 1 · Furnace", { timeout: 15_000 });
  await expect(changed.locator(".arrival__was")).not.toHaveAttribute("data-form", /./);
  if (shots) await page.waitForTimeout(700);
  await shot(page, "change1");
  if (shots) await page.waitForTimeout(700);
  await shot(page, "change2");
  // Over by itself, and then the talk begins.
  await expect(changed).toHaveCount(0);
  await expect(page.locator(".meet__box")).toBeVisible();
  told.next((v) => ({ ...at(v, 8, [{ sign: "snake", form: "neon" }, { sign: "tiger", form: "neon" }, { sign: "dog", form: "demon" }], { boss: "crown" }) }));
  const arrival = page.locator(".arrival--boss");
  await expect(arrival).toBeVisible({ timeout: 15_000 });
  await expect(arrival).toContainText("the boss");
  await expect(arrival).toContainText("Seated for Good");
  if (shots) await page.waitForTimeout(2000);
  await shot(page, "boss");
  await page.getByRole("button", { name: "Skip the entrance" }).click();
  await expect(page.locator(".arrival")).toHaveCount(0);
  await expect(page.locator(".boss-note").first()).toContainText("Seated for Good");
  await finish(table, kris);
});

for (const [held, phone, tablet] of [["sideways", PHONE_LANDSCAPE, TABLET], ["upright", PHONE_PORTRAIT, { width: 820, height: 1180 }]] as const) {
  test(`a run’s end is staged on both screens, the phone held ${held}`, async ({ browser }) => {
    const { table, kris } = await atTheTable(browser, phone, tablet);
    for (const { page } of [table, kris]) {
      const which = page === kris.page ? "phone" : "tablet";
      const run = (v: View, change: View) => ({
        phase: "gameOver",
        run: { ...v.run, charm: "reach", upgrades: ["redDragon", "greenDragon", "kong"], purse: 40, offers: [], rounds: Array.from({ length: 8 }, (_, i) => record(i + 1, i === 5 ? 7 : 3)), ...change },
      });
      const told = await show(page, (v) => run(v, { status: "cleared", round: 8 }));
      const won = page.getByRole("region", { name: "The run, won" });
      await expect(won).toBeInViewport({ ratio: 0.6 });
      await expect(won).toContainText("7 faan");
      await expect(won).toContainText("in round 6");
      await expect(won.getByRole("listitem")).toHaveCount(5);
      await expectNoSidewaysScroll(page);
      if (shots) await page.waitForTimeout(2200);
      await shot(page, `won-${held}-${which}`);
      told.next((v) => run(v, { status: "lost", round: 3, rounds: [record(1, 3), record(2, 5), record(3, 2, false)] }));
      const over = page.getByRole("region", { name: "The run, at its end" });
      await expect(over).toContainText("2 of 8");
      await expect(over).toBeInViewport({ ratio: 0.6 });
      // The day's run is one press away from there, on either screen.
      await page.getByRole("button", { name: "Daily run" }).click();
      expect(told.sent).toContainEqual({ type: "start", daily: true });
      if (shots) await page.waitForTimeout(2600);
      await shot(page, `lost-${held}-${which}`);
    }
    await finish(table, kris);
  });

  test(`the shop deals others, buys back and says what goes together, the phone held ${held}`, async ({ browser }) => {
    const { table, kris } = await atTheTable(browser, phone, tablet);
    for (const { page } of [table, kris]) {
      const which = page === kris.page ? "phone" : "tablet";
      const told = await show(page, (v) => ({
        phase: "gameOver",
        run: {
          ...v.run,
          status: "cleared",
          round: 7,
          boss: "iron",
          charm: "reach",
          terms: { chips: 0, luck: 0, offers: 0, discount: 0 },
          purse: 90,
          rerollCost: 10,
          offers: ["greenDragon", "kong", "dots"],
          upgrades: ["redDragon"],
        },
      }));
      const shop = page.getByRole("region", { name: "Shop" });
      await expect(shop.getByText(/^Completes /)).toHaveCount(1);
      await expect(page.locator(".boss-note").first()).toContainText("Next, the boss · Cold Iron");
      const others = shop.getByRole("button", { name: "See other upgrades for 10 chips" });
      await expect(others).toBeInViewport({ ratio: 0.9 });
      await shot(page, `shop2-${held}-${which}`);
      await others.click();
      await shop.getByRole("button", { name: "Sell…" }).click();
      await shop.getByRole("button", { name: "Sell Red Lantern for 20 chips" }).click();
      expect(told.sent).toEqual([{ type: "reroll" }, { type: "sell", upgrade: "redDragon" }]);
      await expectNoSidewaysScroll(page);
      await shot(page, `sell-${held}-${which}`);
    }
    await finish(table, kris);
  });

  test(`a player who has won chooses how hard the next one is, the phone held ${held}`, async ({ browser }) => {
    const { table, kris } = await gather(browser, { phone, tablet });
    await table.page.getByRole("button", { name: "Start the run" }).click();
    await expect(table.page.getByRole("button", { name: "Choose a perk to start" })).toBeVisible();
    await expect(table.page.getByRole("heading", { name: "How hard" })).toHaveCount(0);
    for (const { page } of [table, kris]) {
      const told = await show(page, (v) => ({ run: { ...v.run, charm: "reach", tierOpen: 1, tier: 1 } }));
      const hard = page.getByRole("group", { name: "How hard" });
      await expect(hard.getByRole("button", { name: /Back Alley/ })).toHaveAttribute("aria-pressed", "true");
      await expect(hard.getByRole("button", { name: /Gambling Den/ })).toBeDisabled();
      await hard.getByRole("button", { name: /Teahouse/ }).click();
      expect(told.sent).toEqual([{ type: "tier", tier: 0 }]);
      await expect(page.getByRole("button", { name: "Start round 1" })).toBeInViewport({ ratio: 0.9 });
      await expectNoSidewaysScroll(page);
      await shot(page, `tier-${held}-${page === kris.page ? "phone" : "tablet"}`);
      // The hardest has the most to say, and one more objective beside it.
      await show(page, (v) => ({
        run: { ...v.run, charm: "reach", tierOpen: 3, tier: 3, objectives: [...v.run!.objectives.slice(0, 3), { kind: "chips", target: 104, title: "Reach 104 chips", progress: "100 now", status: "open" }] },
      }));
      await expect(hard.getByRole("button", { name: /Dragon Gate/ })).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByRole("button", { name: "Start round 1" })).toBeInViewport({ ratio: 0.9 });
      await expectNoSidewaysScroll(page);
      await shot(page, `tier-hardest-${held}-${page === kris.page ? "phone" : "tablet"}`);
    }
    await finish(table, kris);
  });
}

test("the daily run starts from the phone, and says it is one", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await shot(kris.page, "daily-seated");
  await shot(table.page, "daily-seated-tablet");
  await kris.page.getByRole("button", { name: "Daily run" }).click();
  await expect(kris.page.getByRole("heading", { name: "Daily run" })).toBeVisible();
  await expect(table.page.getByRole("heading", { name: "The daily run, before round 1" })).toBeVisible();
  await finish(table, kris);
});

test("a wall running low, a blocked win and a winning count are acted out on the felt", async ({ browser }) => {
  const { table, kris } = await atTheTable(browser);
  const page = table.page;
  const meld = { kind: "pung", tiles: ["we", "we", "we"].map((code, i) => ({ id: `x${i}`, code })), exposed: true, claimedFrom: 1 };
  const low = (v: View): View => ({
    phase: "action",
    turn: 0,
    threat: null,
    claim: null,
    awaitingClaimSeats: [],
    handNumber: v.handNumber,
    wallCount: 7,
    log: [{ id: 100_000, seat: null, text: "" }],
    players: v.players.map((p: View, i: number) => ({ ...p, melds: i === 2 ? [meld] : [], flowers: [] })),
  });
  const told = await show(page, low);
  const rack = page.locator('.rack[data-seat="2"]');
  await expect(rack.getByText("At risk")).toBeVisible();
  await expect(page.locator(".wall-low").first()).toContainText("7");
  await expect(rack.locator(".rack__face")).toHaveAttribute("data-mood", "risk");
  await shot(page, "risk");
  told.next((v) => ({ ...low(v), log: [{ id: 100_000, seat: null, text: "" }, { id: 100_001, seat: 0, text: "", play: { hand: v.handNumber, kind: "swap", tiles: ["p5", "m1"], from: 0, denied: 2 } }] }));
  await expect(rack.locator(".rack__face")).toHaveAttribute("data-mood", "denied");
  await shot(page, "denied");
  const score = {
    faan: 5,
    scoredFaan: 5,
    value: 32,
    limitReached: false,
    patterns: [
      { key: "allPungs", chinese: "對對糊", name: "All Pungs", faan: 3 },
      { key: "upgrade:redDragon", chinese: "", name: "Red Lantern", faan: 1 },
      { key: "synergy:court", chinese: "", name: "Dragon Court (synergy)", faan: 1 },
    ],
  };
  told.next((v) => ({
    ...low(v),
    phase: "handOver",
    result: { type: "win", winner: 2, from: 1, score, payments: [0, -32, 32, 0], dealerKeeps: false },
  }));
  await expect(rack.locator(".rack__face")).toHaveAttribute("data-mood", "won");
  await shot(page, "win-felt");
  await finish(table, kris);
});

test("on one screen the table’s half stages the boss and the run’s end, and the hand’s has the shop", async ({ browser }) => {
  const solo = await open(browser, { width: 930, height: 760 }, { touch: true });
  const { page } = solo;
  await page.goto("/solo");
  await page.getByLabel("Your name").fill("Kris");
  await page.getByRole("button", { name: "Set up the table" }).tap();
  const table = page.frameLocator('iframe[title="The table"]');
  const hand = page.frameLocator('iframe[title="Your hand"]');
  await pressStart(hand);
  await expect(table.locator(".tabletop")).toBeVisible();
  const told = await show(page, (v) => ({
    gameId: v.gameId + 7,
    handNumber: 1,
    players: v.players.map((p: View, i: number) => (i ? { ...p, occupant: { ...p.occupant, ...[{ sign: "ox", form: "demon" }, { sign: "tiger" }, { sign: "dog" }][i - 1] } } : p)),
    run: { ...v.run, round: 8, chapter: { story: "smith", round: 8, first: true, second: true }, boss: "iron" },
  }));
  const boss = table.locator(".arrival--boss");
  await expect(boss).toContainText("Cold Iron", { timeout: 20_000 });
  if (shots) await page.waitForTimeout(1800);
  await shot(page, "solo-boss");
  const rule = (await boss.locator(".arrival__rule").boundingBox())!;
  const felt = (await table.locator(".felt").boundingBox())!;
  expect(rule.y + rule.height).toBeLessThanOrEqual(felt.y + felt.height);
  const over = (change: View) => (v: View) => ({ phase: "gameOver", run: { ...v.run, charm: "reach", upgrades: ["redDragon", "greenDragon"], ...change } });
  told.next(over({ status: "cleared", round: 7, boss: "iron", purse: 90, rerollCost: 10, terms: { chips: 0, luck: 0, offers: 0, discount: 0 }, offers: ["kong", "dots", "ends"] }));
  await expect(hand.getByRole("button", { name: "See other upgrades for 10 chips" })).toBeInViewport({ ratio: 0.9 });
  await page.waitForTimeout(shots ? 1500 : 0);
  await shot(page, "solo-shop");
  told.next(over({ status: "lost", round: 2, offers: [], rounds: [record(1, 3), record(2, 2, false)] }));
  await expect(table.getByRole("region", { name: "The run, at its end" })).toBeInViewport({ ratio: 0.6 });
  await expect(hand.getByRole("region", { name: "The run, at its end" })).toHaveCount(0);
  await page.waitForTimeout(shots ? 2500 : 0);
  await shot(page, "solo-lost");
  await expectNoSidewaysScroll(page);
  await finish(solo);
});
