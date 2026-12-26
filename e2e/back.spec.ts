import { type Browser, type Page, expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, TABLET, deviceAddress, presetPreferences, resetTable, watchErrors } from "./helpers";

/** Shared with the lobby and phone-fit specs; specs run one at a time and each resets it first. */
const ROOM = "TABLE1";
/** Close to square: the felt runs edge to edge and the table's controls sit in its corners. */
const FOLDABLE = { width: 930, height: 780 };

async function open(browser: Browser, viewport: { width: number; height: number }, touch: boolean) {
  const context = await browser.newContext({
    viewport,
    hasTouch: touch,
    isMobile: touch,
    extraHTTPHeaders: { "x-forwarded-for": deviceAddress() },
  });
  const page = await context.newPage();
  await presetPreferences(page, {});
  return { context, page, errors: watchErrors(page) };
}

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
  const start = await open(browser, TABLET, false);
  await start.page.goto("/");
  await start.page.locator(".build-info__latest").click();
  await backCloses(start.page, "Changelog");
  await start.page.getByRole("button", { name: "Show every tile" }).click();
  await backCloses(start.page, "Every tile");
  await start.page.locator(".bench__film").click();
  await backCloses(start.page, "How mahjong works");
  // Closed with its own button instead, a dialog gives its history entry back.
  await start.page.locator(".build-info__latest").click();
  await start.page.getByRole("dialog", { name: "Changelog" }).getByRole("button", { name: "Close" }).click();
  await expect.poll(() => start.page.evaluate(() => history.state?.__overlay ?? null)).toBeNull();
  expect(start.errors).toEqual([]);
  await start.context.close();
});

test("closing the changelog, by Back or Escape, leaves the start page where it was scrolled while it was open", async ({ browser }) => {
  const start = await open(browser, TABLET, false);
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
  expect(start.errors).toEqual([]);
  await start.context.close();
});

test("on a phone, Back closes the settings drawer and the film opened from it; the skip link reaches the seats", async ({
  browser,
  request,
}) => {
  await resetTable(request, ROOM);
  const kris = await open(browser, PHONE_LANDSCAPE, true);
  await kris.page.goto(`/room/${ROOM}?seat=0&name=Kris`);
  await expect(kris.page.getByRole("list", { name: "Seats" })).toBeVisible();

  await expectSkipLink(kris.page, '[aria-label="Seats"]');

  await kris.page.getByRole("button", { name: "Settings" }).first().click();
  await backCloses(kris.page, "Settings");
  await kris.page.getByRole("button", { name: "Settings" }).first().click();
  await kris.page.getByRole("button", { name: "Watch the film" }).click();
  await backCloses(kris.page, "How mahjong works");
  await expect(kris.page.getByRole("dialog")).toHaveCount(0);
  expect(kris.errors).toEqual([]);
  await kris.context.close();
});

test("in a game, the phone's skip link lands on its moves, and Back closes the table's corner menu", async ({
  browser,
  request,
}) => {
  await resetTable(request, ROOM);
  const kris = await open(browser, PHONE_LANDSCAPE, true);
  await kris.page.goto(`/room/${ROOM}?seat=0&name=Kris`);
  const table = await open(browser, FOLDABLE, false);
  await table.page.goto(`/room/${ROOM}?seat=table`);
  await expect(table.page.getByText("1 of 4 seated")).toBeVisible();

  await expectSkipLink(table.page, '[aria-label="Seats"]');

  await table.page.getByRole("button", { name: /^(Deal|Play the computer)$/ }).click();
  const skipDeal = table.page.getByRole("button", { name: "Skip the deal" });
  if (await skipDeal.isVisible().catch(() => false)) await skipDeal.click();
  await expect(kris.page.locator(".phone__hand")).toBeVisible();

  // A fresh load, so Tab starts from the top rather than from the last press.
  await kris.page.reload();
  await expect(kris.page.locator(".phone__hand")).toBeVisible();
  await expectSkipLink(kris.page, ".phone__dock");

  const menu = table.page.getByRole("button", { name: /^Table menu/ });
  await menu.click();
  await expect(table.page.getByRole("button", { name: "Redeal" })).toBeVisible();
  const url = table.page.url();
  await table.page.goBack();
  await expect(table.page.getByRole("button", { name: "Redeal" })).toHaveCount(0);
  expect(table.page.url()).toBe(url);

  for (const side of [table, kris]) {
    expect(side.errors, side.errors.join("\n")).toEqual([]);
    await side.context.close();
  }
});
