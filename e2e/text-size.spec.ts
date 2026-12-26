import { type Browser, type Page, expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, TABLET, deviceAddress, expectNoSidewaysScroll, presetPreferences, resetTable, watchErrors } from "./helpers";

/** Shared with other specs; specs run one at a time and each resets it first. */
const ROOM = "TABLE3";

async function open(browser: Browser, viewport: { width: number; height: number }, touch: boolean, size: string) {
  const context = await browser.newContext({
    viewport,
    hasTouch: touch,
    isMobile: touch,
    extraHTTPHeaders: { "x-forwarded-for": deviceAddress() },
  });
  const page = await context.newPage();
  await presetPreferences(page, {});
  await page.addInitScript((value: string) => window.localStorage.setItem("hk-mahjong.text-size", value), size);
  return { context, page, errors: watchErrors(page) };
}

/** Every control on the phone stays on the glass, and nothing scrolls sideways. */
async function phoneFits(phone: Page) {
  await expectNoSidewaysScroll(phone);
  const outside = await phone.evaluate(() =>
    [...document.querySelectorAll(".phone__bar button, .phone__controls button, .phone__hand .tile")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)).length,
  );
  expect(outside, "controls off the phone's screen").toBe(0);
}

for (const size of ["70", "130"]) {
  test(`at ${size}% text the size applies before paint and the table and a phone still fit`, async ({ browser, request }) => {
    await resetTable(request, ROOM);
    const table = await open(browser, TABLET, false, size);
    await table.page.goto(`/room/${ROOM}?seat=table`);
    const phone = await open(browser, PHONE_LANDSCAPE, true, size);
    await phone.page.goto(`/room/${ROOM}?seat=0&name=Kris`);

    for (const page of [table.page, phone.page]) {
      await expect(page.locator("html")).toHaveAttribute("data-text", size);
    }
    const scale = (page: Page) =>
      page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--text-scale").trim());
    expect(Number(await scale(table.page))).toBeCloseTo(Number(size) / 100, 2);

    await expect(table.page.getByText("Kris").first()).toBeVisible();
    await table.page.getByRole("button", { name: /^(Deal|Play the computer)$/ }).click();
    const skip = table.page.getByRole("button", { name: "Skip the deal" });
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await expect(phone.page.locator(".phone__hand")).toBeVisible();

    await phoneFits(phone.page);
    await expectNoSidewaysScroll(table.page);
    if (process.env.TEXT_SIZE_SHOTS) {
      await table.page.screenshot({ path: `${process.env.TEXT_SIZE_SHOTS}/table-${size}.png` });
      await phone.page.screenshot({ path: `${process.env.TEXT_SIZE_SHOTS}/phone-${size}.png` });
    }
    expect([...table.errors, ...phone.errors]).toEqual([]);
    await table.context.close();
    await phone.context.close();
  });
}
