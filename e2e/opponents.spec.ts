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

/** Show the tablet its table as it is dealt in a later round; playing up to one takes many minutes. */
async function inRound(page: Page, forms: (string | undefined)[]): Promise<void> {
  let real: { version: number; players: { occupant: object }[] } | null = null;
  await page.route("**/api/runs/state*", async (route) => {
    if (!real) {
      const url = new URL(route.request().url());
      url.search = "";
      real = await (await route.fetch({ url: url.href })).json();
    }
    const players = real!.players.map((p, i) => (i ? { ...p, occupant: { ...p.occupant, form: forms[i - 1] } } : p));
    await route.fulfill({ json: { ...real!, version: real!.version + 1000, players } });
  });
}

for (const [round, forms] of [["round 2", ["furnace", "furnace", "furnace"]], ["the last round", ["neon", "neon", "demon"]]] as const) {
  test(`the opponents of ${round} arrive rebuilt, on their racks as well as in the dialog`, async ({ browser }) => {
    const { table, kris } = await gather(browser, {
      tabletOptions: { stored: { "hk-mahjong.appearance": JSON.stringify({ portraits: "inkwash", rev: 2 }) } },
    });
    await startRun(table.page, kris.page);
    const page = table.page;
    await inRound(page, [...forms]);
    const meet = page.getByRole("dialog", { name: "Meet your opponents" });
    const labels = { furnace: "Upgrade 1 · Furnace", neon: "Upgrade 2 · Neon", demon: "Boss · Demon" };
    for (const [i, form] of forms.entries()) {
      await expect(meet.getByText(labels[form])).toBeVisible();
      expect(await picture(page, ".meet__bust")).toContain(`/opponents/${form}/`);
      if (process.env.SHOP_SHOTS) await page.waitForTimeout(500);
      if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-form-${form}-${i}.png` });
      await meet.getByRole("button", { name: i < 2 ? "Next" : "Play" }).click();
    }
    for (const form of new Set(forms)) expect(await picture(page, `.rack .portrait--pixel[data-form="${form}"]`)).toContain(`/opponents/pixel/${form}/`);
    await expectNoSidewaysScroll(page);
    if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-form-racks-${forms[2]}.png` });
    await finish(table, kris);
  });
}
