import { type Page, expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, expectNoSidewaysScroll, gather, open, pressStart, sitDown, scan, startRun } from "./helpers";

const shots = process.env.EFFECT_SHOTS;

type View = Record<string, any>;
type Change = (real: View) => View;

/** What these pages are told from now on. What a perk needs to happen is up to the deal, so the views are the test's own. */
async function script(pages: Page[], screens = pages.length): Promise<(change: Change) => Promise<void>> {
  let step = 0;
  let changes: Change[] = [];
  let held: View | null = null;
  const told = new Set<string>();
  for (const page of pages) {
    await page.route("**/api/runs/state*", async (route) => {
      const url = new URL(route.request().url());
      url.search = "";
      const real = await (await route.fetch({ url: url.href })).json();
      // The table behind it plays on, so what the test did not touch stays as it was first seen.
      held ??= { log: [{ id: 100_000, seat: null, text: "" }], handNumber: real.handNumber, wallCount: real.wallCount };
      const at = { ...real, ...held, phase: "action", turn: 0, threat: null, claim: null, awaitingClaimSeats: [], result: null };
      const shown = changes.reduce((view, change) => ({ ...view, ...change(view) }), at);
      await route.fulfill({ json: { ...shown, version: real.version + 1000 * (step + 1) } });
      told.add(route.request().headers().authorization);
    });
  }
  // What happens next is told apart from what each screen was showing, so each has to have been told that first.
  await expect.poll(() => told.size, { timeout: 15_000 }).toBe(screens);
  return async (change) => {
    changes = [...changes, change];
    step += 1;
  };
}

const play = (seat: number, note: View): Change => (view) => ({
  log: [...view.log, { id: view.log.at(-1).id + 1, seat, text: "", play: { hand: view.handNumber, ...note } }],
});
const withPerk = (charm: string): Change => (view) => ({ run: { ...view.run, charm } });

test("gems, knockouts and perks are shown on both screens as they happen, and clear away", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  // The tests run muted; this one listens. The switch is read as a page opens, and a page may sound once it has been touched.
  for (const { page } of [table, kris]) {
    await page.evaluate(() => localStorage.setItem("hk-mahjong.muted", "0"));
    await page.reload();
  }
  await startRun(table.page, kris.page);
  await table.page.getByRole("button", { name: "Skip", exact: true }).click();
  const tell = await script([table.page, kris.page]);
  await tell(withPerk("trade"));
  await table.page.waitForTimeout(1500);
  const moves: [string, Change, RegExp, number][] = [
    ["gem", play(0, { kind: "swap", tiles: ["p5", "m1"], from: 0, denied: 2 }), /Turned away.* does not win on 5/, 2],
    ["out", play(1, { kind: "out", tiles: [] }), /Knocked out.* are the new wall/, 1],
    ["trade", play(0, { kind: "trade", tiles: ["dr", "dr", "dr"], given: ["m1", "m2", "m3"], from: 3 }), /Trading Post.*Your chow/, 2],
  ];
  // Which notes were right is for the unit tests; this is that a browser let any of them sound.
  for (const { page } of [table, kris])
    await page.evaluate(() => {
      const { start } = OscillatorNode.prototype;
      Object.assign(window, { tones: 0 });
      OscillatorNode.prototype.start = function (...at) {
        if (this.context.state === "running") (window as unknown as { tones: number }).tones += 1;
        return start.apply(this, at);
      };
    });
  const tones = (page: Page) => page.evaluate(() => (window as unknown as { tones: number }).tones);
  for (const [name, move, words, flights] of moves) {
    const before = [await tones(table.page), await tones(kris.page)];
    await tell(move);
    for (const { page } of [table, kris]) {
      const badge = page.locator(`.effect:has([data-emblem="${name}"])`);
      await expect(badge).toHaveText(words);
      await expect(badge).toBeInViewport({ ratio: 1 });
      await expectNoSidewaysScroll(page);
    }
    for (const [i, { page }] of [table, kris].entries()) await expect.poll(() => tones(page), name).toBeGreaterThan(before[i]);
    // Only the table has racks for tiles to cross between.
    await expect(table.page.locator(".flight")).toHaveCount(flights);
    if (shots) await table.page.screenshot({ path: `${shots}-${name}-tablet.png` });
    if (shots) await kris.page.screenshot({ path: `${shots}-${name}-phone.png` });
    for (const { page } of [table, kris]) await expect(page.locator(".effect")).toHaveCount(0, { timeout: 6000 });
  }
  for (const { page, errors, context } of [table, kris]) {
    await page.unrouteAll({ behavior: "wait" });
    expect(errors).toEqual([]);
    await context.close();
  }
});

test("a win shows each upgrade that paid beside its line of the breakdown", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  const tell = await script([table.page, kris.page]);
  const line = (key: string, name: string, faan: number) => ({ key, name, chinese: "", faan });
  const paid = ["redDragon", "oneSuit", "pearl", "moon", "mountain"];
  await tell((view) => ({
    phase: "handOver",
    scores: [24, -8, -8, -8],
    result: {
      type: "win",
      winner: 0,
      from: null,
      payments: [24, -8, -8, -8],
      dealerKeeps: true,
      score: {
        patterns: [line("selfDrawn", "Self-drawn", 1), ...paid.map((id) => line(`upgrade:${id}`, `${id} (upgrade)`, 1))],
        faan: 6,
        scoredFaan: 3,
        value: 8,
        limitReached: true,
      },
    },
    history: view.history,
  }));
  await expect(kris.page.locator('.phone-result__pattern .emblem')).toHaveCount(5);
  if (shots) await kris.page.screenshot({ path: `${shots}-win-phone.png` });
  await expect(table.page.locator(".faan-ledger__row .emblem")).toHaveCount(5);
  if (shots) await table.page.screenshot({ path: `${shots}-ledger-tablet.png` });
  for (const { page, context } of [table, kris]) {
    await page.unrouteAll({ behavior: "wait" });
    await context.close();
  }
});

test("on one screen the table's half says it, and the hand's half does not say it again", async ({ browser }) => {
  const solo = await open(browser, { width: 930, height: 760 }, { touch: true });
  const { page } = solo;
  await page.goto("/");
  await page.getByRole("link", { name: "Play on this screen alone" }).tap();
  await page.getByLabel("Your name").fill("Kris");
  await page.getByRole("button", { name: "Set up the table" }).tap();
  const table = page.frameLocator('iframe[title="The table"]');
  const hand = page.frameLocator('iframe[title="Your hand"]');
  await pressStart(hand);
  await table.getByRole("button", { name: "Skip", exact: true }).tap();
  const tell = await script([page], 2);
  await tell(play(0, { kind: "swap", tiles: ["p5", "m1"], from: 0, denied: 2 }));
  await expect(table.locator(".effect")).toBeInViewport({ ratio: 1 });
  await expect(hand.locator(".effect")).toHaveCount(0);
  if (shots) await page.screenshot({ path: `${shots}-solo.png` });
  await page.unrouteAll({ behavior: "wait" });
  await solo.context.close();
});

test("with reduced motion the words still come up, and nothing flies", async ({ browser }) => {
  const table = await open(browser, { width: 1180, height: 820 }, { still: true });
  await table.page.goto("/table");
  const kris = await open(browser, PHONE_LANDSCAPE, { touch: true, still: true });
  await sitDown(kris.page, await scan(table.page));
  await startRun(table.page, kris.page);
  const tell = await script([table.page]);
  await tell(play(1, { kind: "out", tiles: [] }));
  const badge = table.page.locator(".effect");
  await expect(badge).toContainText("Knocked out");
  await expect(table.page.locator(".flights")).toBeHidden();
  expect(await badge.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await table.page.unrouteAll({ behavior: "wait" });
  await table.context.close();
  await kris.context.close();
});
