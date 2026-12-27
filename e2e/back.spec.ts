import { type Page, expect, test } from "@playwright/test";
import { TABLET, finish, gather, open, startRun } from "./helpers";

/** Close to square: the felt runs edge to edge and the table's controls sit in its corners. */
const FOLDABLE = { width: 930, height: 780 };

/** Back closes the dialog, and the page under it stays where it was. */
async function backCloses(page: Page, name: string | RegExp) {
  const url = page.url();
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  expect(page.url()).toBe(url);
}

async function expectSkipLink(page: Page, landsBefore: string) {
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  const length = await page.evaluate(() => history.length);
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  expect(await page.evaluate(() => history.length)).toBe(length);
  expect(page.url()).not.toContain("#");
  // The next stop is past the header or the bar.
  await page.keyboard.press("Tab");
  expect(await page.evaluate((selector) => Boolean(document.activeElement?.closest(selector)), landsBefore)).toBe(true);
}

test("Back closes the start page's changelog, tile sheet and film, and leaves the page alone", async ({ browser }) => {
  const start = await open(browser, TABLET);
  await start.page.goto("/");
  await start.page.locator(".build-info__latest").click();
  await backCloses(start.page, "Changelog");
  await start.page.getByRole("button", { name: "Show every tile" }).click();
  await backCloses(start.page, "Every tile");
  await start.page.getByRole("button", { name: "How to play" }).click();
  await backCloses(start.page, "How mahjong works");
  // Closed with its own button instead, a dialog gives its history entry back.
  await start.page.locator(".build-info__latest").click();
  await start.page.getByRole("dialog", { name: "Changelog" }).getByRole("button", { name: "Close" }).click();
  await expect.poll(() => start.page.evaluate(() => history.state?.__overlay ?? null)).toBeNull();
  await finish(start);
});

test("closing the changelog, by Back or Escape, leaves the start page where it was scrolled while it was open", async ({ browser }) => {
  const start = await open(browser, TABLET);
  await start.page.goto("/");
  await start.page.addStyleTag({ content: "body { min-height: 400vh; }" });
  const changelog = start.page.getByRole("dialog", { name: "Changelog" });
  for (const close of ["Back", "Escape"]) {
    await start.page.evaluate(() => window.scrollTo(0, 0));
    await start.page.locator(".build-info__latest").click();
    await expect(changelog).toBeVisible();
    // The dialog takes its history entry in an effect, which can run just after it first paints.
    await expect.poll(() => start.page.evaluate(() => Boolean(history.state?.__overlay))).toBe(true);
    await start.page.evaluate(() => window.scrollTo(0, 900));
    if (close === "Back") await start.page.goBack();
    else await start.page.keyboard.press("Escape");
    await expect(changelog).toHaveCount(0);
    await expect.poll(() => start.page.evaluate(() => history.state?.__overlay ?? null)).toBeNull();
    await start.page.waitForTimeout(300);
    expect(await start.page.evaluate(() => Math.round(window.scrollY)), `after ${close}`).toBe(900);
    expect(await start.page.evaluate(() => history.scrollRestoration)).toBe("auto");
  }
  await finish(start);
});

test("on the phone, Back closes the settings drawer and the film opened from it", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  await kris.page.getByRole("button", { name: "Settings" }).first().click();
  await backCloses(kris.page, "Settings");
  await kris.page.getByRole("button", { name: "Settings" }).first().click();
  await kris.page.getByRole("button", { name: "Watch the film" }).click();
  await backCloses(kris.page, "How mahjong works");
  await expect(kris.page.getByRole("dialog")).toHaveCount(0);
  await finish(table, kris);
});

test("the skip links land past the controls, and Back closes the table's corner menu", async ({ browser }) => {
  const { table, kris } = await gather(browser, { tablet: FOLDABLE });
  await table.page.reload();
  await expect(table.page.getByRole("heading", { name: "Kris is seated" })).toBeVisible();
  await expectSkipLink(table.page, ".gather__foot");
  await startRun(table.page, kris.page);

  // A fresh load, so Tab starts from the top rather than from the last press.
  await kris.page.reload();
  await expect(kris.page.locator(".phone__hand")).toBeVisible();
  await expectSkipLink(kris.page, ".phone__dock");

  await table.page.getByRole("button", { name: /^Table menu/ }).click();
  await expect(table.page.getByRole("button", { name: "Change phone" })).toBeVisible();
  const url = table.page.url();
  await table.page.goBack();
  await expect(table.page.getByRole("button", { name: "Change phone" })).toHaveCount(0);
  expect(table.page.url()).toBe(url);
  await finish(table, kris);
});
