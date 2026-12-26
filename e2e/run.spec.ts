import { type Page, expect, test } from "@playwright/test";
import {
  PHONE_LANDSCAPE,
  TABLET,
  finish,
  gather,
  open,
  scan,
  sitDown,
  startRun,
  tableState,
} from "./helpers";

const phoneTiles = (phone: Page) => phone.locator(".phone__hand [data-tile-id]");
const tableDiscards = (table: Page, seat: number) =>
  table.locator(`.discards[data-seat="${seat}"] .tile`);

test("a phone's discard lands on the table, once", async ({ browser }) => {
  const table = await open(browser, TABLET);
  await table.page.goto("/table");
  await expect(table.page.getByRole("button", { name: "Start the run" })).toBeDisabled();

  const phone = await open(browser, PHONE_LANDSCAPE, { touch: true });
  // Every buzz the phone asks for, in order, so the test can read them back.
  await phone.page.addInitScript(() => {
    const buzzes: unknown[] = [];
    (window as unknown as { buzzes: unknown[] }).buzzes = buzzes;
    navigator.vibrate = ((pattern: unknown) => {
      buzzes.push(pattern);
      return true;
    }) as typeof navigator.vibrate;
  });
  await sitDown(phone.page, await scan(table.page), "Tester");
  // The ticket is spent, and out of the address: a reload keeps the seat.
  await expect(phone.page.getByRole("heading", { name: "Seated as Tester" })).toBeVisible();
  expect(phone.page.url()).not.toContain("#");
  await expect(table.page.getByRole("heading", { name: "Tester is seated" })).toBeVisible();

  await table.page.getByRole("button", { name: "Start the run" }).click();
  // Slow enough that the turn cannot come round again before the table is paused below.
  await table.page.getByRole("group", { name: "Computer speed" }).getByRole("button", { name: "Very slow" }).click();
  // The phone deals its hand in time with the table: stacks yet to reach
  // this seat are held out of sight, face down as the hand is.
  await expect(phone.page.getByRole("button", { name: /Hand hidden, \d+ tiles/ })).toBeVisible();
  const held = () =>
    phone.page.evaluate(
      () =>
        [...document.querySelectorAll(".phone__hand .tile")].filter((el) => Number(getComputedStyle(el).opacity) < 0.5)
          .length,
    );
  expect(await held()).toBeGreaterThanOrEqual(8);
  // Skipping the deal clears it off the felt at once, and the phone's hand comes straight in.
  const skip = table.page.getByRole("button", { name: "Skip the deal" });
  await skip.click();
  await expect(table.page.locator(".deal")).toHaveCount(0);
  await expect(skip).toHaveCount(0);
  await expect.poll(held, { timeout: 3_000 }).toBe(0);

  // Every hand arrives face down on the phone; its owner turns it up.
  await phone.page.getByRole("button", { name: /Hand hidden, \d+ tiles/ }).tap();
  // East deals, and this phone is East: a person can open the hand whenever
  // their hand is up, deal or no deal.
  const live = phone.page.locator(".phone__hand [data-tile-id]:not([aria-disabled])");
  await expect(live.first()).toBeVisible({ timeout: 4_000 });
  await expect(phoneTiles(phone.page)).toHaveCount(14);
  // Let the row finish tipping up and the drawn tile land before reading
  // where anything is.
  await phone.page.evaluate(() =>
    Promise.all(
      document
        .querySelector(".phone__hand")!
        .getAnimations({ subtree: true })
        .filter((a) => a instanceof CSSAnimation)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  // The deal is over, so a hand turned up now is simply there: nothing drops
  // in again under a finger reaching for it.
  expect(await held()).toBe(0);
  // A tile dragged along the hand parts the rest to show where it would
  // land, and lands there.
  const order = () => phoneTiles(phone.page).evaluateAll((els) => els.map((el) => el.getAttribute("data-tile-id")));
  const picked = (await order())[1];
  const a = (await phoneTiles(phone.page).nth(1).boundingBox())!;
  const b = (await phoneTiles(phone.page).nth(4).boundingBox())!;
  await phone.page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await phone.page.mouse.down();
  // Held, it grows so it can be read past the finger.
  await expect(phoneTiles(phone.page).nth(1)).toHaveClass(/tile--peek/);
  for (let step = 1; step <= 10; step++) {
    await phone.page.mouse.move(a.x + a.width / 2 + ((b.x - a.x) * step) / 10, a.y + a.height / 2 + 4);
  }
  await phone.page.waitForTimeout(300);
  await expect(phone.page.locator(".phone__hand .tile--dragging")).toHaveCount(1);
  const parted = await phoneTiles(phone.page).evaluateAll((els) =>
    els.slice(2, 5).map((el) => getComputedStyle(el).translate),
  );
  expect(parted.every((t) => t !== "none" && !/^0px( 0px)?$/.test(t)), `parted: ${parted}`).toBe(true);
  await phone.page.mouse.up();
  await expect.poll(async () => (await order()).indexOf(picked)).toBe(4);

  // The turn arriving buzzes the phone.
  await expect
    .poll(() => phone.page.evaluate(() => (window as unknown as { buzzes: unknown[] }).buzzes))
    .toContainEqual([35]);

  // On your move a gold frame is drawn just inside the edge, and nothing is
  // written under it: not the prompt, nor the play log down the left.
  await expect(phone.page.locator(".phone--acting")).toHaveCount(1);
  const clearance = await phone.page.evaluate(() => {
    const frame = document.querySelector(".phone--acting")!;
    const inside = frame.getBoundingClientRect().left + parseFloat(getComputedStyle(frame).outlineWidth);
    return [".phone__status > *", ".playlog"].map((q) => document.querySelector(q)!.getBoundingClientRect().left - inside);
  });
  expect(Math.min(...clearance), `clearance from the frame: ${clearance}`).toBeGreaterThan(0);

  // First tap arms the tile, the second throws it.
  const tile = live.first();
  await tile.tap();
  await expect(phone.page.getByRole("status").filter({ hasText: /^Discard / })).toBeVisible();
  await tile.tap();

  await expect(phoneTiles(phone.page)).toHaveCount(13);
  // It lands once: in East's pond, or, when a computer seat claims it, in that
  // seat's new set instead. The deal is seeded from the clock, so either can happen.
  const landed = async () => {
    const view = await tableState(table.page);
    const claimed = view.players.some((p) => p.melds.some((m) => m.claimedFrom === 0));
    return (await tableDiscards(table.page, 0).count()) + (claimed ? 1 : 0);
  };
  await expect.poll(landed).toBe(1);
  // Held here, or a computer's claim could bring the turn, and a fourteenth tile, straight back.
  await table.page.getByRole("button", { name: "Pause" }).first().click();
  await expect(table.page.locator(".felt__paused")).toBeVisible();
  // Still one after the next poll: a second throw on the way would land now.
  await table.page.waitForTimeout(2500);
  expect(await landed()).toBe(1);
  await expect(phoneTiles(phone.page)).toHaveCount(13);
  await table.page.getByRole("button", { name: "Resume" }).first().click();
  await expect(table.page.locator(".felt__paused")).toHaveCount(0);
  // Either way East's pond shows it: a tile to tap, which picks out every copy
  // of it on the table, or the space left where a computer seat took it.
  if ((await tableDiscards(table.page, 0).count()) === 1) {
    await table.page.locator('.discards[data-seat="0"] .discards__pick').first().click();
    await expect(table.page.getByRole("status").filter({ hasText: / on the table/ })).toBeVisible();
    await expect(table.page.locator(".felt--matching")).toHaveCount(1);
  } else {
    await expect(table.page.locator('.discards[data-seat="0"] .discards__gap')).toHaveCount(1);
  }
  // Nothing on the table cuts short a call on a discard.
  await expect(table.page.getByRole("button", { name: /^Skip waiting/ })).toHaveCount(0);

  await finish(table, phone);
});

test("one phone plays: a second is refused, until the tablet changes phones", async ({ browser }) => {
  const table = await open(browser, TABLET);
  await table.page.goto("/table");
  const code = await scan(table.page);
  const kris = await open(browser, PHONE_LANDSCAPE, { touch: true });
  await sitDown(kris.page, code);
  await expect(kris.page.getByRole("heading", { name: "Seated as Kris" })).toBeVisible();

  // The same code, photographed before it went away.
  const other = await open(browser, PHONE_LANDSCAPE, { touch: true });
  await sitDown(other.page, code, "Srini");
  await expect(other.page.locator(".lobby__error")).toContainText("Somebody is already playing");
  await expect(other.page.getByRole("button", { name: "Sit down" })).toBeEnabled();
  // The refusal is what the browser logs.
  other.errors.length = 0;

  await expect(table.page.getByRole("heading", { name: "Kris is seated" })).toBeVisible();
  await startRun(table.page, kris.page);
  const hand = (await tableState(table.page)).handNumber;

  // Mid-hand, the tablet frees the seat: the hand waits under a new code, which any phone may pick up.
  table.page.once("dialog", (dialog) => void dialog.accept());
  await table.page.getByRole("button", { name: "Change phone" }).click();
  await expect(table.page.getByRole("dialog", { name: "Scan to sit down" })).toBeVisible();
  await expect(kris.page.getByRole("heading", { name: "Scan the tablet’s code" })).toBeVisible();
  kris.errors.length = 0;
  await sitDown(other.page, await scan(table.page), "Srini");
  await expect(other.page.locator(".phone__hand")).toBeVisible();
  await expect(table.page.getByRole("dialog", { name: "Scan to sit down" })).toHaveCount(0);
  expect((await tableState(table.page)).handNumber).toBe(hand);
  await expect(table.page.locator('.rack[data-seat="0"]')).toContainText("Srini");
  await finish(table, kris, other);
});

test("both devices pick the run up again where it was, from the start page", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  await table.page.goto("/");
  await table.page.getByRole("link", { name: "Go back to your table" }).click();
  await expect(table.page.locator(".felt")).toBeVisible();
  await kris.page.goto("/");
  await kris.page.getByRole("link", { name: "Go back to your hand" }).click();
  await expect(kris.page.locator(".phone__hand")).toBeVisible();
  await finish(table, kris);
});

test("a table that does not animate the deal does not hold play for it", async ({ browser }) => {
  const { table, kris } = await gather(browser, { tabletOptions: { still: true } });
  await table.page.getByRole("button", { name: "Start the run" }).click();
  // Nothing to skip on a still screen, and nothing to wait for either: the
  // player deals, and can throw at once.
  await expect(kris.page.getByText("Your turn — discard a tile.")).toBeVisible({ timeout: 6_000 });
  await expect(table.page.getByRole("button", { name: "Skip the deal" })).toHaveCount(0);
  await finish(table, kris);
});
