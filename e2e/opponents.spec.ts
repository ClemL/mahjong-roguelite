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
  test(`the opponents play out the start of a story on ${name}, in the style the table chose`, async ({ browser }) => {
    const { table, kris } = await gather(browser, {
      tablet,
      tabletOptions: { stored: { "hk-mahjong.appearance": JSON.stringify({ portraits: look, rev: 2 }) } },
    });
    await startRun(table.page, kris.page);
    const page = table.page;
    const meet = page.getByRole("dialog", { name: /, part 1$/ });
    await expect(meet).toBeVisible();
    const seen: string[] = [];
    const count = Number(/1 of (\d+)/.exec(await meet.innerText())![1]);
    for (let line = 1; line <= count; line += 1) {
      await expect(meet).toContainText(`${line} of ${count}`);
      seen.push(await picture(page, ".meet__bust"));
      // All of the box is on the screen, and none of it is over the side panel.
      const felt = (await page.locator(".felt").boundingBox())!;
      const box = (await page.locator(".meet__box").boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(felt.x);
      expect(box.x + box.width).toBeLessThanOrEqual(felt.x + felt.width);
      expect(box.y + box.height).toBeLessThanOrEqual(felt.y + felt.height);
      if (process.env.SHOP_SHOTS) await page.waitForTimeout(500);
      if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-meet-${tablet.width}-${seen.length}.png` });
      await meet.getByRole("button", { name: line < count ? "Next" : "Play" }).click();
    }
    await expect(meet).toBeHidden();
    expect(new Set(seen).size).toBeGreaterThanOrEqual(2);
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

interface Seated {
  sign: string;
  form?: "furnace" | "neon" | "demon";
}

/** As many as a run is asked in its last round, with what the round did to two of them. */
const ASKED = [
  { kind: "winHands", target: 2, title: "Win 2 hands", progress: "0 of 2", status: "open", onTrack: null },
  { kind: "bigHand", target: 3, title: "Win a hand worth 3 faan or more", progress: "no win yet", status: "open", onTrack: null, change: "up" },
  { kind: "selfDraw", target: 1, title: "Win on a tile you drew yourself", progress: "0 of 1", status: "open", onTrack: null, change: "new" },
  { kind: "claims", target: 5, title: "Make 5 sets from discards or kongs", progress: "0 of 5", status: "open", onTrack: null },
  { kind: "safeHands", target: 1, title: "Throw no more than one winning tile", progress: "0 thrown", status: "open", onTrack: true },
  { kind: "place", target: 2, title: "Finish the round first or second on chips", progress: "1st now", status: "open", onTrack: true },
];

/** Show the tablet its table as it is dealt in a later round; playing up to one takes many minutes. */
async function inRound(page: Page, chapter: { story: string; round: number; first: boolean; second: boolean }, seated: Seated[]): Promise<void> {
  let real: { version: number; run: object; players: { occupant: object }[]; actions?: object | null } | null = null;
  await page.route("**/api/runs/state*", async (route) => {
    if (!real) {
      const url = new URL(route.request().url());
      url.search = "";
      real = await (await route.fetch({ url: url.href })).json();
    }
    const players = real!.players.map((p, i) => (i ? { ...p, occupant: { ...p.occupant, form: undefined, ...seated[i - 1] } } : p));
    // The deal is random, and one that can kong or win at once shows that on the phone in place of the objectives.
    const actions = real!.actions && { ...real!.actions, canWin: false, kongs: [] };
    await route.fulfill({ json: { ...real!, version: real!.version + 1000, run: { ...real!.run, round: chapter.round, chapter, objectives: ASKED }, players, actions } });
  });
}

// One round halfway down a branch, with somebody still as they were, and one with a boss.
for (const [round, chapter, seated, title] of [
  ["round 5", { story: "smith", round: 5, first: true, second: false }, [{ sign: "tiger", form: "neon" }, { sign: "rat", form: "furnace" }, { sign: "dog" }], "The Smith’s Bargain, part 5"],
  ["the last round", { story: "throne", round: 8, first: false, second: true }, [{ sign: "snake", form: "neon" }, { sign: "tiger", form: "neon" }, { sign: "dog", form: "demon" }], "The Empty Throne, part 8"],
] as const) {
  test(`the story of ${round} is told by whoever is there, rebuilt as far as they have been`, async ({ browser }) => {
    const { table, kris } = await gather(browser, {
      tabletOptions: { stored: { "hk-mahjong.appearance": JSON.stringify({ portraits: "inkwash", rev: 2 }) } },
    });
    await startRun(table.page, kris.page);
    const page = table.page;
    await inRound(page, chapter, [...seated]);
    const meet = page.getByRole("dialog", { name: title });
    await expect(meet).toBeVisible();
    const labels = { furnace: "Upgrade 1 · Furnace", neon: "Upgrade 2 · Neon", demon: "Boss · Demon" };
    const count = Number(/1 of (\d+)/.exec(await meet.innerText())![1]);
    for (let line = 1; line <= count; line += 1) {
      await expect(meet).toContainText(`${line} of ${count}`);
      const sign = await page.locator(".meet__bust").getAttribute("data-sign");
      const who = (seated as readonly Seated[]).find((s) => s.sign === sign)!;
      if (who.form) await expect(meet.getByText(labels[who.form])).toBeVisible();
      else await expect(meet.locator(".meet__form")).toHaveCount(0);
      expect(await picture(page, ".meet__bust")).toContain(`/opponents/${who.form ?? "inkwash"}/${sign}`);
      if (process.env.SHOP_SHOTS) await page.waitForTimeout(500);
      if (process.env.SHOP_SHOTS) await page.screenshot({ path: `${process.env.SHOP_SHOTS}-story-${chapter.round}-${line}.png` });
      await meet.getByRole("button", { name: line < count ? "Next" : "Play" }).click();
    }
    await expect(meet).toBeHidden();
    // Every round of the run on one line of the side panel, whatever the font and the text size make of the count beside it.
    for (const scale of ["1", "1.3"]) {
      const track = await page.getByRole("list", { name: "Rounds of this run" }).first().evaluate((list, value) => {
        document.documentElement.style.setProperty("--text-scale", value);
        const tops = [...list.children].map((el) => el.getBoundingClientRect().top);
        document.documentElement.style.removeProperty("--text-scale");
        return tops;
      }, scale);
      expect(track).toHaveLength(8);
      expect(new Set(track).size, `text at ${scale}`).toBe(1);
    }
    // What the round changed is said in words on both screens, and the phone keeps its hand clear of the longest list.
    await inRound(kris.page, chapter, [...seated]);
    for (const p of [page, kris.page]) {
      const list = p.getByRole("list", { name: "Objectives" }).first();
      await expect(list.locator(".objective")).toHaveCount(ASKED.length);
      await expect(list.locator(".objective__change")).toHaveText(["Raised", "New"]);
      if (p === kris.page) {
        // All six are clear of the bar above and the hand below.
        const area = (await p.locator(".phone__controls").boundingBox())!;
        const box = (await list.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(area.y - 1);
        expect(box.y + box.height).toBeLessThanOrEqual(area.y + area.height + 1);
      }
      await expectNoSidewaysScroll(p);
      if (process.env.SHOP_SHOTS) await p.screenshot({ path: `${process.env.SHOP_SHOTS}-asked-${p === page ? "tablet" : "phone"}.png` });
    }
    for (const { form } of seated as readonly Seated[]) if (form) expect(await picture(page, `.rack .portrait--pixel[data-form="${form}"]`)).toContain(`/opponents/pixel/${form}/`);
    await expectNoSidewaysScroll(page);
    await finish(table, kris);
  });
}
