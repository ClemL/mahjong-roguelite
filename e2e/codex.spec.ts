import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, fingerDrag, finish, gather, startRun } from "./helpers";

const TABS = ["The run", "Rules", "Upgrades", "Characters"];

test("the codex opens on both screens, every page of it scrolls to its end, and Back closes it", async ({ browser }) => {
  const { table, kris } = await gather(browser);
  await startRun(table.page, kris.page);
  await kris.page.getByRole("button", { name: /Settings/ }).first().tap();
  for (const { page } of [table, kris]) {
    const phone = page === kris.page;
    await page.getByRole("button", { name: "Codex" }).click();
    const codex = page.getByRole("dialog", { name: "Codex" });
    for (const name of TABS) {
      await codex.getByRole("tab", { name }).click();
      const body = codex.getByRole("tabpanel", { name });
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
  await finish(table, kris);
});
