import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, fingerDrag, finish, gather, startRun } from "./helpers";

const TABS = ["The run", "Rules", "Upgrades", "Characters"];

test("the codex opens on both screens, every page of it scrolls to its end, and Back closes it", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  await kris.page.getByRole("button", { name: /Settings/ }).first().tap();
  for (const { page } of [table, kris]) {
    const phone = page === kris.page;
    await page.getByRole("button", { name: "Codex", exact: true }).click();
    const codex = page.getByRole("dialog", { name: "Codex" });
    for (const name of TABS) {
      await codex.getByRole("tab", { name }).click();
      const body = codex.getByRole("tabpanel", { name });
      // One round in: the three at the table are written up, and nothing has been bought.
      if (name === "Characters") await expect(body.getByText("Not met yet")).toHaveCount(9);
      if (name === "Upgrades") await expect(body.getByText(/^You have bought 0 of the/)).toBeVisible();
      await expect(body).toBeInViewport({ ratio: 0.95 });
      await expectNoSidewaysScroll(page);
      expect(await body.evaluate((el) => el.scrollWidth - el.clientWidth), name).toBeLessThanOrEqual(1);
      expect(await body.evaluate((el) => el.scrollTop), name).toBe(0);
      if (process.env.CODEX_SHOTS) {
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${process.env.CODEX_SHOTS}-${phone ? "phone" : "tablet"}-${name.replace(" ", "-")}.png` });
      }
      await body.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await expect(body.locator("li, tr, p, dd").last()).toBeInViewport({ ratio: 0.9 });
    }
    if (phone) {
      // Under a finger too, over a phone page that has its own uses for a swipe.
      await codex.getByRole("tab", { name: "Characters" }).tap();
      const body = codex.getByRole("tabpanel");
      const box = (await body.boundingBox())!;
      await fingerDrag(page, { x: box.x + 200, y: box.y + box.height - 30 }, { x: box.x + 200, y: box.y + 20 });
      await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(40);
    }
    await page.goBack();
    await expect(codex).toHaveCount(0);
  }
  // Back closed the codex alone: the settings it was opened from are still there.
  await expect(kris.page.getByRole("switch", { name: "Keep awake" })).toBeVisible();

  // The start page knows the phone's player, and nobody on a tablet that is only ever the table.
  for (const { page } of [table, kris]) {
    await page.goto("/");
    // The footer's newest change is a button too, and may name the codex.
    await expect(page.locator(".build-info__latest")).toBeVisible();
    await page.getByRole("button", { name: "Codex", exact: true }).click();
    await page.getByRole("tab", { name: "Characters" }).click();
    await expect(page.getByText("Not met yet")).toHaveCount(page === kris.page ? 9 : 12);
  }
  await finish(table, kris);
});
