import { expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, expectNoSidewaysScroll, finish, gather } from "./helpers";

test("a phone lists every achievement, what it unlocks and what the next run starts with", async ({ browser }) => {
  const { table, kris } = await gather(browser, { phone: PHONE_LANDSCAPE });
  const { page } = kris;
  const totals = { runs: 4, runsWon: 0, bestRound: 3, roundsCleared: 7, objectivesMet: 21, handsPlayed: 60, handsWon: 14, bestFaan: 5 };
  const earned = ["offTheMark", "selfMade", "bigFish", "topOfTheTable", "halfway"];
  await page.route("**/api/progress", (route) =>
    route.fulfill({ json: { totals, past: { earned, roundsCleared: 7, handsWon: 14 }, recent: [], kept: true } }),
  );
  await page.reload();
  const progress = page.getByRole("region", { name: "Your progress" });
  await expect(progress.getByText("5 of 16")).toBeVisible();
  await expect(progress.getByText("40 chips in your purse for the first shop")).toBeVisible();
  const board = page.getByRole("region", { name: "Achievements" });
  await expect(board.getByRole("listitem")).toHaveCount(16);
  // Earned is ringed as well as ticked.
  const ring = (title: string) =>
    board.getByRole("listitem").filter({ hasText: title }).evaluate((el) => getComputedStyle(el).borderColor);
  expect(await ring("Off the Mark")).not.toBe(await ring("Hat Trick"));
  await expect(board.getByText("Clear 10 rounds, over all your runs · 7 of 10")).toBeVisible();
  await board.getByText("Old Hand").scrollIntoViewIfNeeded();
  await expect(board.getByText("Old Hand")).toBeInViewport();
  await expectNoSidewaysScroll(page);
  if (process.env.SHOP_SHOTS) {
    await page.screenshot({ path: `${process.env.SHOP_SHOTS}-ach-end.png` });
    await board.evaluate((el) => el.scrollIntoView());
    await page.screenshot({ path: `${process.env.SHOP_SHOTS}-ach-board.png` });
    await progress.evaluate((el) => el.scrollIntoView({ block: "end" }));
    await page.screenshot({ path: `${process.env.SHOP_SHOTS}-ach-top.png` });
  }
  await finish(table, kris);
});
