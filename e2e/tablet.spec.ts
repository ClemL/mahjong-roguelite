import { expect, test } from "@playwright/test";
import { PHONE_PORTRAIT, TABLET, expectNoSidewaysScroll, finish, gather, startRun } from "./helpers";

/** A OnePlus Open opened out, in Chrome: close to square. */
const FOLDABLE = { width: 930, height: 780 };

test("a widescreen tablet squares the felt beside the run; a squarer one runs it edge to edge", async ({ browser }) => {
  const { table, kris } = await gather(browser, { tabletOptions: { still: true } });
  await startRun(table.page, kris.page);

  // Square felt, the bar gone, and the panel beside it with the run in it.
  await expect(table.page.locator(".tabletop--wide")).toBeVisible();
  const box = (await table.page.locator(".felt").boundingBox())!;
  expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
  await expect(table.page.locator(".tabletop__bar")).toHaveCount(0);
  const side = table.page.getByRole("complementary", { name: /^The run/ });
  await expect(side.getByRole("region", { name: "Round" })).toContainText("Round 1 of 6 · hand 1");
  await expect(side.getByRole("region", { name: "Scores" })).toContainText("Kris");
  // Three objectives in the first round, seen without scrolling.
  const objectives = side.getByRole("region", { name: "Objectives" });
  await expect(objectives.locator(".objective")).toHaveCount(3);
  await expect(objectives).toBeInViewport({ ratio: 1 });

  // A pane closes on its ×, and comes back.
  await side.getByRole("button", { name: "Hide Scoring" }).click();
  await expect(side.getByRole("region", { name: "Scoring" })).toHaveCount(0);
  await side.getByRole("button", { name: /Show hidden panes/ }).click();
  await expect(side.getByRole("region", { name: "Scoring" })).toBeVisible();

  await table.page.setViewportSize(FOLDABLE);
  await expect(table.page.locator(".side")).toHaveCount(0);
  await expect(table.page.locator(".tabletop__bar")).toHaveCount(0);
  const menu = table.page.getByRole("button", { name: /^Table menu/ });
  const feltBox = (await table.page.locator(".felt").boundingBox())!;
  const menuBox = (await menu.boundingBox())!;
  expect(menuBox.x - feltBox.x).toBeLessThan(90);
  expect(menuBox.y - feltBox.y).toBeLessThan(90);
  await menu.click();
  await expect(table.page.getByRole("button", { name: "Change phone" })).toBeVisible();
  await table.page.keyboard.press("Escape");
  await expect(table.page.getByRole("button", { name: "Change phone" })).toHaveCount(0);
  await finish(table, kris);
});

test("held upright, the table and the phone are turned on their side", async ({ browser }) => {
  // A tablet stood upright is still laid out landscape, and wide enough to split.
  const { table, kris } = await gather(browser, {
    tablet: { width: TABLET.height, height: TABLET.width },
    phone: PHONE_PORTRAIT,
    tabletOptions: { touch: true, still: true },
  });
  for (const { page } of [table, kris]) {
    const shape = await page.evaluate(() => {
      const app = document.querySelector<HTMLElement>(".app")!;
      return { turn: getComputedStyle(document.querySelector(".screen")!).transform, w: app.offsetWidth, h: app.offsetHeight };
    });
    // A quarter turn clockwise, and the page itself wider than it is tall.
    expect(shape.turn).toMatch(/^matrix\(0, 1, -1, 0,/);
    expect(shape.w).toBeGreaterThan(shape.h);
    await expectNoSidewaysScroll(page);
  }
  await startRun(table.page, kris.page);
  await expect(table.page.locator(".tabletop--wide")).toBeVisible();
  await finish(table, kris);
});
