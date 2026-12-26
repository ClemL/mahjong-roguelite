import { type Browser, expect, test, type Page } from "@playwright/test";
import { PHONE_LANDSCAPE, TABLET, deviceAddress, presetPreferences, resetTable, watchErrors } from "./helpers";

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

/** Shared with the other room specs; specs run one at a time and each resets it first. */
const ROOM = "TABLE1";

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

test("the tablet and a phone each offer to install from their settings", async ({ browser, request }) => {
  await resetTable(request, ROOM);
  const table = await open(browser, TABLET, false);
  await table.page.goto(`/room/${ROOM}?seat=table`);
  const kris = await open(browser, PHONE_LANDSCAPE, true);
  await kris.page.goto(`/room/${ROOM}?seat=0&name=Kris`);
  await expect(table.page.getByText("Kris").first()).toBeVisible();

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

  expect(table.errors).toEqual([]);
  expect(kris.errors).toEqual([]);
  await table.context.close();
  await kris.context.close();
});
