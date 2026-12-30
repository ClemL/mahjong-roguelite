import { expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, PHONE_PORTRAIT, choosePerk, expectNoSidewaysScroll, finish, gather, open } from "./helpers";

const shots = process.env.TUTORIAL_SHOTS;
const first = { touch: true, stored: { "hk-mahjong.tutorial": "no" } };

for (const [held, phone] of [["sideways", PHONE_LANDSCAPE], ["upright", PHONE_PORTRAIT]] as const) {
  test(`the tutorial opens before a first run, with the phone held ${held}, and every page fits`, async ({ browser }) => {
    const { table, kris } = await gather(browser, { phone, phoneOptions: first });
    await table.page.getByRole("button", { name: "Start the run" }).click();
    const titles = ["Objectives", "Perks", "Gems", "The shop"];
    for (const [i, title] of titles.entries()) {
      const dialog = kris.page.getByRole("dialog", { name: title });
      await expect(dialog).toBeVisible();
      const on = dialog.getByRole("button", { name: i < titles.length - 1 ? "Next" : "Done" });
      await expect(on).toBeInViewport({ ratio: 1 });
      await expect(dialog.getByRole("button", { name: "Skip tutorial" })).toBeInViewport({ ratio: 1 });
      await expect(dialog.locator(".tutorial__text")).toBeInViewport({ ratio: 1 });
      await expectNoSidewaysScroll(kris.page);
      if (shots) await kris.page.screenshot({ path: `${shots}-${held}-${i}.png` });
      await on.tap();
    }
    await expect(kris.page.getByRole("dialog")).toHaveCount(0);
    // It is the phone's to open: the tablet only offers it.
    await expect(table.page.getByRole("dialog")).toHaveCount(0);
    await expect(table.page.getByRole("button", { name: "Tutorial" })).toBeVisible();
    await choosePerk(kris.page);
    await expect(table.page.locator(".tabletop")).toBeVisible();
    await finish(table, kris);
  });
}

test("the tutorial fits a phone played alone, open or folded, at the largest text too", async ({ browser }) => {
  for (const [size, width, height] of [["100", 930, 760], ["130", 864, 930], ["130", 946, 425]] as const) {
    const stored = { "hk-mahjong.tutorial": "no", "hk-mahjong.text-size": size };
    const solo = await open(browser, { width, height }, { touch: true, stored });
    await solo.page.goto("/");
    await solo.page.getByRole("link", { name: "Play on this screen alone" }).tap();
    await solo.page.getByLabel("Your name").fill("Kris");
    await solo.page.getByRole("button", { name: "Set up the table" }).tap();
    const hand = solo.page;
    await hand.getByRole("button", { name: "Start the run" }).tap();
    for (const name of ["Next", "Next", "Next", "Done"]) {
      await expect(hand.getByRole("button", { name: "Skip tutorial" })).toBeInViewport({ ratio: 1 });
      await expect(hand.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
      await expect(hand.locator(".tutorial__text")).toBeInViewport({ ratio: 1 });
      if (shots) await solo.page.screenshot({ path: `${shots}-solo-${size}-${height}-${name}.png` });
      await hand.getByRole("button", { name }).tap();
    }
    await expect(hand.getByRole("dialog")).toHaveCount(0);
    await finish(solo);
  }
});

test("the tutorial can be skipped, by its button or by Back, and stays away until asked for", async ({ browser }) => {
  const { table, kris } = await gather(browser, { phoneOptions: first });
  await table.page.getByRole("button", { name: "Start the run" }).click();
  const dialog = kris.page.getByRole("dialog");
  await kris.page.getByRole("button", { name: "Skip tutorial" }).tap();
  await expect(dialog).toHaveCount(0);
  await kris.page.reload();
  await expect(kris.page.getByRole("region", { name: "Choose a perk" })).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await kris.page.getByRole("button", { name: "Tutorial" }).tap();
  await expect(kris.page.getByRole("dialog", { name: "Objectives" })).toBeVisible();
  await kris.page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(kris.page.getByRole("region", { name: "Choose a perk" })).toBeVisible();
  await finish(table, kris);
});
