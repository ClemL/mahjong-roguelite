import { type Page, expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, PHONE_PORTRAIT, expectNoSidewaysScroll, finish, gather, open, scan } from "./helpers";

const shots = process.env.INSTALL_SHOTS;

type Icon = { src: string; sizes?: string; type?: string; purpose?: string };

/** Stands in for Chrome's install offer, which a headless browser never makes. */
async function offerInstall(page: Page, outcome: "accepted" | "dismissed") {
  await page.evaluate((outcome) => {
    const w = window as unknown as { __prompted?: number };
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: () => {
        w.__prompted = (w.__prompted ?? 0) + 1;
        return Promise.resolve();
      },
      userChoice: Promise.resolve({ outcome, platform: "web" }),
    });
    window.dispatchEvent(event);
  }, outcome);
}

const prompted = (page: Page) => page.evaluate(() => (window as unknown as { __prompted?: number }).__prompted ?? 0);

test("the manifest has what Android needs to install the app", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBeTruthy();
  const manifest = await (await request.get(href!)).json();
  expect(manifest.name).toBeTruthy();
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBeTruthy();
  const icons: Icon[] = manifest.icons;
  for (const [size, purpose] of [["192x192", "any"], ["512x512", "any"], ["512x512", "maskable"]] as const) {
    const icon = icons.find((i) => i.sizes === size && i.type === "image/png" && (i.purpose ?? "any").split(" ").includes(purpose));
    expect(icon, `${purpose} PNG at ${size}`).toBeTruthy();
    const res = await request.get(new URL(icon!.src, page.url()).toString());
    expect(res.ok(), icon!.src).toBe(true);
    expect(res.headers()["content-type"]).toContain("image/png");
  }
});

test("the tablet and the phone each offer to install from their settings", async ({ browser }) => {
  const { table, kris } = await gather(browser);

  // The tablet: no offer from the browser yet, so the row says where to look.
  await table.page.getByRole("button", { name: "Settings" }).first().click();
  await table.page.getByRole("tab", { name: /^This tablet/ }).click();
  const tabletRow = table.page.getByRole("group", { name: "Install as an app" });
  await expect(tabletRow).toContainText(/address bar|Add to Home screen/);
  await expect(tabletRow.getByRole("button")).toHaveCount(0);

  // Chrome makes its offer; the row turns into a button that opens Chrome's own dialog.
  await offerInstall(table.page, "accepted");
  await tabletRow.getByRole("button", { name: "Install" }).click();
  await expect(tabletRow).toContainText("Installed. Open Mahjong from the home screen");
  expect(await prompted(table.page)).toBe(1);

  // The phone, under "On this phone"; declining leaves the written steps.
  await offerInstall(kris.page, "dismissed");
  await kris.page.getByRole("button", { name: "Settings" }).tap();
  const phoneRow = kris.page.getByRole("dialog").getByRole("group", { name: "Install as an app" });
  await expect(phoneRow).toContainText("this phone's home screen");
  await phoneRow.getByRole("button", { name: "Install" }).tap();
  await expect(phoneRow.getByRole("button")).toHaveCount(0);
  expect(await prompted(kris.page)).toBe(1);

  await finish(table, kris);
});

for (const [held, phone] of [["sideways", PHONE_LANDSCAPE], ["upright", PHONE_PORTRAIT]] as const) {
  test(`a phone held ${held} is offered the app on the start page and as it sits down`, async ({ browser }) => {
    const table = await open(browser, { width: 1180, height: 820 });
    await table.page.goto("/table");
    const address = await scan(table.page);
    const { page, errors, context } = await open(browser, phone, { touch: true });
    // With a table and a hand to go back to, the start page is as tall as it gets.
    await page.goto("/");
    await page.evaluate(() => ["hk-mahjong.run-table", "hk-mahjong.run-seat"].forEach((key) => localStorage.setItem(key, "worn out")));
    for (const [name, url] of [["start", "/"], ["join", address]]) {
      await page.goto(url);
      if (name === "start") {
        await expect(page.getByRole("link", { name: "Go back to your hand" })).toBeVisible();
        // Gone before the next page, which would try to take the seat up again.
        await page.evaluate(() => localStorage.removeItem("hk-mahjong.run-seat"));
      }
      const row = page.getByRole("group", { name: "Install as an app" });
      await expect(row).toContainText("Install as an app");
      await offerInstall(page, "accepted");
      const button = row.getByRole("button", { name: "Install" });
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
      await expectNoSidewaysScroll(page);
      if (shots) await page.screenshot({ path: `${shots}-${name}-${held}.png` });
      await button.tap();
      await expect(row).toContainText("Installed. Open Mahjong from the home screen");
    }
    // Chrome's own list of what stops a page from being installed. A test's browser is always a private window, which is one.
    const cdp = await context.newCDPSession(page);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== "in-incognito")).toEqual([]);
    expect(errors).toEqual([]);
    await context.close();
    await table.context.close();
  });
}
