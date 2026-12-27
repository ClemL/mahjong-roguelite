import { type Page, expect, test } from "@playwright/test";
import { TABLET, expectNoSidewaysScroll, finish, gather, startRun } from "./helpers";

/** The address of the picture an element is showing, once it is known to be a real one. */
async function picture(page: Page, selector: string): Promise<string> {
  const url = await page.locator(selector).first().evaluate((el) => /url\("([^"]+)"\)/.exec(getComputedStyle(el).backgroundImage)?.[1] ?? "");
  const size = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img.naturalWidth;
  }, url);
  expect(size, url).toBeGreaterThanOrEqual(80);
  return url;
}

// A widescreen tablet with its side panel, and a foldable's squarer screen without one.
for (const [name, tablet, look] of [["a widescreen tablet", TABLET, "underworld"], ["a foldable", { width: 900, height: 800 }, "inkwash"]] as const) {
  test(`the round's opponents introduce themselves on ${name}, in the style the table chose`, async ({ browser }) => {
    const { table, kris } = await gather(browser, {
      tablet,
      tabletOptions: { stored: { "hk-mahjong.appearance": JSON.stringify({ portraits: look, rev: 2 }) } },
    });
    await startRun(table.page, kris.page);
    const page = table.page;
    const meet = page.getByRole("dialog", { name: "Meet your opponents" });
    await expect(meet).toBeVisible();
    const seen: string[] = [];
    for (const button of ["Next", "Next", "Play"]) {
      seen.push(await picture(page, ".meet__bust"));
      // All of the box is on the screen, and none of it is over the side panel.
      const felt = (await page.locator(".felt").boundingBox())!;
      const box = (await page.locator(".meet__box").boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(felt.x);
      expect(box.x + box.width).toBeLessThanOrEqual(felt.x + felt.width);
      expect(box.y + box.height).toBeLessThanOrEqual(felt.y + felt.height);
      if (process.env.SHOP_SHOTS) await page.waitForTimeout(500);
      if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-meet-${tablet.width}-${seen.length}.png` });
      await meet.getByRole("button", { name: button }).click();
    }
    await expect(meet).toBeHidden();
    expect(new Set(seen).size).toBe(3);
    for (const url of seen) expect(url).toContain(`/opponents/${look}/`);
    await expectNoSidewaysScroll(page);

    // The three are on their racks as sprites, the same whatever the style. Another style reaches both screens.
    await expect(page.locator(".rack .portrait--pixel")).toHaveCount(3);
    expect(await picture(page, ".rack .portrait--pixel")).toContain("/opponents/pixel/");
    if (tablet.width === TABLET.width) {
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page.getByRole("tab", { name: /Look/ }).click();
      await page.getByRole("button", { name: /^Woodblock/ }).click();
      await expect(page.locator("html")).toHaveAttribute("data-portraits", "woodblock");
      await expect(kris.page.locator("html")).toHaveAttribute("data-portraits", "woodblock");
      if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-look.png` });
    }
    await finish(table, kris);
  });
}
