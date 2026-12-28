import { type Page, expect, test } from "@playwright/test";
import { PHONE_PORTRAIT, expectNoSidewaysScroll, gather, startRun } from "./helpers";

const shots = process.env.VOLUME_SHOTS;

/** How loud each group is really set, read off the page's own audio. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const made: GainNode[] = [];
    const { createGain } = AudioContext.prototype;
    AudioContext.prototype.createGain = function () {
      const node = createGain.call(this);
      // The first two a page makes are the two volumes.
      if (made.length < 2) made.push(node);
      return node;
    };
    Object.assign(window, { gains: () => made.map((n) => Math.round(n.gain.value * 100) / 100) });
  });
const gains = (page: Page) => page.evaluate(() => (window as unknown as { gains: () => number[] }).gains());

test("tiles and effects have a volume each, on both screens, kept for next time", async ({ browser }) => {
  // Upright, so the phone's page is turned on its side: a slider has to follow a finger there too.
  const { table, kris } = await gather(browser, { phone: PHONE_PORTRAIT });
  for (const { page } of [table, kris]) {
    await listen(page);
    await page.evaluate(() => localStorage.setItem("hk-mahjong.muted", "0"));
    await page.reload();
  }
  await startRun(table.page, kris.page);
  await table.page.getByRole("button", { name: "Skip", exact: true }).click();

  await table.page.getByRole("button", { name: "Settings" }).first().click();
  await table.page.getByRole("tab", { name: /This tablet/ }).click();
  const effects = table.page.getByRole("slider", { name: "Effects volume" });
  const tiles = table.page.getByRole("slider", { name: "Tile volume" });
  await expect(tiles).toHaveValue("50");
  await effects.focus();
  await effects.press("End");
  await expect(effects).toHaveValue("100");
  await tiles.press("Home");
  await expect(table.page.locator("output").filter({ hasText: "Off" })).toHaveCount(1);
  await expect.poll(() => gains(table.page)).toEqual([0, 2.83]);
  if (shots) await table.page.screenshot({ path: `${shots}-tablet.png` });
  await table.page.getByRole("switch", { name: "Sound", exact: true }).first().click();
  await expect(effects).toBeDisabled();
  await expect.poll(() => gains(table.page)).toEqual([0, 0]);

  const phone = kris.page;
  await phone.getByRole("button", { name: "Settings" }).first().tap();
  const slider = phone.getByRole("slider", { name: "Tile volume" });
  await slider.scrollIntoViewIfNeeded();
  await expect(slider).toHaveValue("50");
  // Along the slider is down the glass, held like this.
  const box = (await slider.boundingBox())!;
  expect(box.height).toBeGreaterThan(box.width);
  const cdp = await kris.context.newCDPSession(phone);
  const x = box.x + box.width / 2;
  const at = (share: number) => [{ x, y: box.y + box.height * share }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0.5) });
  for (const share of [0.6, 0.7, 0.8, 0.9]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(share) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThanOrEqual(85);
  await expectNoSidewaysScroll(phone);
  if (shots) await phone.screenshot({ path: `${shots}-phone.png` });
  const chosen = await slider.inputValue();
  // A quick drag must not cost the player their next tap.
  await phone.getByRole("button", { name: "Close" }).tap();
  await expect(slider).toHaveCount(0);
  await phone.reload();
  await phone.getByRole("button", { name: "Settings" }).first().tap();
  await expect(phone.getByRole("slider", { name: "Tile volume" })).toHaveValue(chosen);
  for (const { errors, context } of [table, kris]) {
    expect(errors).toEqual([]);
    await context.close();
  }
});
