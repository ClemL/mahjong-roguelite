import { type Page, expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, finish, gather, startRun } from "./helpers";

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
  test(`at ${size}% text the size applies before paint and the table and a phone still fit`, async ({ browser }) => {
    const sized = { stored: { "hk-mahjong.text-size": size } };
    const { table, kris } = await gather(browser, { tabletOptions: sized, phoneOptions: sized });

    for (const page of [table.page, kris.page]) {
      await expect(page.locator("html")).toHaveAttribute("data-text", size);
    }
    const scale = (page: Page) =>
      page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--text-scale").trim());
    expect(Number(await scale(table.page))).toBeCloseTo(Number(size) / 100, 2);

    // The waiting screens fit too, before a tile is dealt.
    await expectNoSidewaysScroll(table.page);
    await expectNoSidewaysScroll(kris.page);
    await startRun(table.page, kris.page);

    await phoneFits(kris.page);
    await expectNoSidewaysScroll(table.page);
    if (process.env.TEXT_SIZE_SHOTS) {
      await table.page.screenshot({ path: `${process.env.TEXT_SIZE_SHOTS}/table-${size}.png` });
      await kris.page.screenshot({ path: `${process.env.TEXT_SIZE_SHOTS}/phone-${size}.png` });
    }
    await finish(table, kris);
  });
}
