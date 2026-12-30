import { type Page, expect, test } from "@playwright/test";
import { type Device, expectNoSidewaysScroll, finish, open, pressStart, settleHand } from "./helpers";

/** A OnePlus Open opened out: full screen upright, and lying down with the browser's bars. Then folded. */
const UPRIGHT = { width: 864, height: 930 };
const LYING = { width: 930, height: 760 };
const FOLDED = { width: 946, height: 425 };
/** Folded, with the browser's bars taking what they take. */
const FOLDED_SHORT = { width: 880, height: 345 };
const COVER_UPRIGHT = { width: 425, height: 946 };
const shot = process.env.SOLO_SHOTS;
const picture = async (page: Page, name: string) => void (shot && (await page.screenshot({ path: `${shot}-${name}.png` })));

async function playAlone(browser: Parameters<typeof open>[0], viewport: { width: number; height: number }, still = false): Promise<Device> {
  const solo = await open(browser, viewport, { touch: true, still });
  const { page } = solo;
  await page.goto("/");
  await page.getByRole("link", { name: "Play on this screen alone" }).tap();
  await page.getByLabel("Your name").fill("Kris");
  await page.getByRole("button", { name: "Set up the table" }).tap();
  await pressStart(page);
  await expect(page.locator(".solo-table")).toBeVisible();
  return solo;
}

/** Past the deal and what the opponents say as they sit down. */
async function toTheHand(page: Page): Promise<void> {
  const deal = page.getByRole("button", { name: "Skip the deal" });
  if (await deal.isVisible().catch(() => false)) await deal.tap();
  await page.getByRole("button", { name: "Skip", exact: true }).tap();
  await expect.poll(() => page.locator(".phone__hand .tile").count()).toBeGreaterThan(12);
  await settleHand(page);
}

/** Whatever is on the table is inside the box it belongs in, and the box on the screen. */
async function nothingSpills(page: Page, what: string): Promise<void> {
  const spilt = () => page.evaluate(() => {
    const spills: string[] = [];
    const inside: [string, string][] = [
      [".solo-pond .tile", ".solo-pond"],
      [".solo-seat__open .tile", ".solo-seat"],
      [".solo-coach button", ".solo-coach"],
      [".solo-coach .tile", ".solo-coach"],
      [".solo-info .objective", ".solo-info"],
      [".solo-info .objective__text", ".objective"],
      [".solo-table", ".phone--solo"],
      [".phone__hand .tile", ".phone--solo"],
      [".phone__melds .tile", ".phone--solo"],
    ];
    for (const [selector, box] of inside) {
      for (const el of document.querySelectorAll(selector)) {
        const r = el.getBoundingClientRect();
        const b = el.closest(box)!.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.left < b.left - 3 || r.right > b.right + 3 || r.top < b.top - 3 || r.bottom > b.bottom + 3) spills.push(selector);
        else if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1) spills.push(`${selector} off the screen`);
      }
    }
    return [...new Set(spills)];
  });
  // A tile on its way to its pond is over the edge of it until it lands.
  await expect.poll(spilt, { message: what }).toEqual([]);
}

type View = any;

/** Shows the page a table of the test's making, over the real one, and changes it. */
async function told(page: Page): Promise<(change: (real: View) => View) => void> {
  let change: (real: View) => View = () => ({});
  let step = 1000;
  await page.route("**/api/runs/state*", async (route) => {
    const url = new URL(route.request().url());
    url.search = "";
    const real = await (await route.fetch({ url: url.href })).json();
    await route.fulfill({ json: { ...real, ...change(real), version: real.version + step } });
  });
  return (next) => {
    change = next;
    step += 1000;
  };
}

const tile = (code: string, n: number) => ({ id: `t${code}${n}`, code });
const pond = (count: number) => [...Array(count)].map((_, i) => tile(`${"mps"[i % 3]}${(i % 9) + 1}`, 20 + i));
const meld = (type: string, codes: string[], n: number) => ({ type, concealed: false, claimedFrom: 3, tiles: codes.map((code, i) => tile(code, n * 10 + i)) });

for (const [name, viewport] of [["opened out, upright", UPRIGHT], ["opened out, lying down", LYING], ["folded", FOLDED]] as const) {
  test(`one phone is the table and the hand, ${name}`, async ({ browser }) => {
    const solo = await playAlone(browser, viewport);
    const { page } = solo;
    await toTheHand(page);
    await page.waitForTimeout(1500);
    await expect(page.locator(viewport === FOLDED ? ".phone--strip" : ".phone--open")).toBeVisible();
    // Three opponents, the right way up, and a hand nobody else is there to see.
    await expect(page.locator(".solo-seat")).toHaveCount(3);
    await expect(page.locator(".phone__hand")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: /^Hand hidden/ })).toHaveCount(0);
    await expectNoSidewaysScroll(page);
    await nothingSpills(page, name);
    await picture(page, `play-${viewport.width}`);

    // Tap a tile, then throw it. The table takes it, whichever way up the phone is by then.
    await page.locator(".phone__hand .tile").first().tap();
    await page.locator(".solo-coach").getByRole("button", { name: "Discard", exact: true }).tap();
    await expect(page.getByRole("button", { name: /^Take back/ })).toBeVisible();
    await nothingSpills(page, `${name}, after a throw`);

    // Coming back finds the same run.
    await page.goto("/");
    await page.getByRole("link", { name: "Go back to your run on this screen" }).tap();
    await expect(page.locator(".phone__hand")).toBeVisible();
    await finish(solo);
  });
}

test("folding and opening the phone in the middle of a turn changes the layout and nothing else", async ({ browser }) => {
  const solo = await playAlone(browser, UPRIGHT, true);
  const { page } = solo;
  await page.getByRole("button", { name: "Skip", exact: true }).tap();
  const discard = page.locator(".solo-coach").getByRole("button", { name: "Discard", exact: true });
  await page.locator(".phone__hand .tile").first().tap();
  await expect(discard).toBeVisible();
  for (const [viewport, layout] of [[FOLDED, ".phone--strip"], [COVER_UPRIGHT, ".phone--strip"], [LYING, ".phone--open"], [UPRIGHT, ".phone--open"]] as const) {
    await page.setViewportSize(viewport);
    await expect(page.locator(layout)).toBeVisible();
    await expect(discard).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".phone__hand")).toBeInViewport({ ratio: 1 });
  }
  // Held upright the cover is turned on its side, like every other page: the hand runs down the glass.
  await page.setViewportSize(COVER_UPRIGHT);
  const hand = (await page.locator(".phone__hand").boundingBox())!;
  expect(hand.height).toBeGreaterThan(hand.width);
  await discard.tap();
  await expect(page.getByRole("button", { name: /^Take back/ })).toBeVisible();
  await finish(solo);
});

for (const viewport of [UPRIGHT, LYING, FOLDED, FOLDED_SHORT]) {
  test(`a table as full as it gets fits, ${viewport.width}×${viewport.height}`, async ({ browser }) => {
    const solo = await playAlone(browser, viewport, true);
    const { page } = solo;
    await page.getByRole("button", { name: "Skip", exact: true }).tap();
    const show = await told(page);
    const last = { tile: tile("p5", 900), from: 3 };
    const option = (type: string, codes: string[]) => ({ id: type + codes.join(), type, tileIds: [], codes });
    // A discard with as many claims on it as there can be.
    show((real) => ({
      phase: "claiming",
      players: real.players.map((p: View, i: number) => ({ ...p, flowers: [tile("f1", i), tile("f2", i)], discards: i === 3 ? [...pond(16), last.tile] : pond(17) })),
      lastDiscard: last,
      lastPlayed: last,
      awaitingClaimSeats: [0],
      claim: {
        options: [option("chow", ["p3", "p4", "p5"]), option("chow", ["p4", "p5", "p6"]), option("chow", ["p5", "p6", "p7"]), option("pung", ["p5", "p5", "p5"]), option("kong", ["p5", "p5", "p5", "p5"])],
        declared: [],
      },
    }));
    await expect(page.locator(".claims button")).toHaveCount(6);
    await nothingSpills(page, "six claims");
    await picture(page, `claims-${viewport.height}`);

    // Late on, with sets down all round and six objectives.
    const sets = [meld("chow", ["m1", "m2", "m3"], 31), meld("pung", ["s7", "s7", "s7"], 32), meld("kong", ["s5", "s5", "s5", "s5"], 33)];
    show((real) => ({
      phase: "action",
      turn: 1,
      claim: null,
      lastDiscard: last,
      lastPlayed: last,
      wallCount: 6,
      players: real.players.map((p: View, i: number) => ({
        ...p,
        // The longest name there is, whoever sat down.
        occupant: i === 0 ? p.occupant : { ...p.occupant, name: "Trickster Hou" },
        melds: sets,
        flowers: [tile("f1", i), tile("f2", i)],
        ...(i === 0 ? { hand: ["m4", "m5", "p2", "p2"].map((code, n) => tile(code, 70 + n)) } : {}),
        handCount: 4,
        discards: i === 3 ? [...pond(17), last.tile] : pond(18),
      })),
      run: { ...real.run, round: 7, objectives: [...real.run.objectives, ...real.run.objectives].slice(0, 6) },
    }));
    // Waiting on 3 and 6 of characters, and told so between turns.
    await expect(page.locator(".solo-coach__under")).toContainText("You are ready:");
    await expect(page.locator(".solo-info .objective")).toHaveCount(6);
    await nothingSpills(page, "late in a round");
    await picture(page, `late-${viewport.height}`);
    // And with the text as large as the settings make it.
    await page.evaluate(() => (document.documentElement.dataset.text = "130"));
    await nothingSpills(page, "late in a round, in large text");
    await picture(page, `large-${viewport.height}`);
    await page.unrouteAll({ behavior: "wait" });
    await finish(solo);
  });
}

test("the coach names the throw that leaves the hand ready, and picks it up without throwing it", async ({ browser }) => {
  const solo = await playAlone(browser, FOLDED, true);
  const { page } = solo;
  await page.getByRole("button", { name: "Skip", exact: true }).tap();
  const show = await told(page);
  const hand = "m1 m2 m3 m4 m5 m6 p7 p8 p9 dr dr p4 p5 ww".split(" ").map((code, n) => tile(code, 70 + n));
  show((real) => ({ players: real.players.map((p: View, i: number) => (i ? p : { ...p, hand, handCount: 14, flowers: [], melds: [] })) }));
  const coach = page.locator(".solo-coach");
  await expect(coach).toContainText("Throw West Wind and you are ready");
  await expect(coach).toContainText(/8 left · \d+ faan · \+\d+, or \+\d+ on your own draw/);
  await coach.getByRole("button", { name: "Throw West Wind" }).tap();
  await expect(coach).toContainText("Discard West Wind?");
  await expect(coach.getByRole("button", { name: "Discard", exact: true })).toBeInViewport({ ratio: 1 });
  await coach.getByRole("button", { name: "Keep" }).tap();
  await expect(coach.getByRole("button", { name: "Throw West Wind" })).toBeVisible();
  await page.unrouteAll({ behavior: "wait" });
  await finish(solo);
});

test("pausing, the settings and everyone's discards are all in the one menu", async ({ browser }) => {
  const solo = await playAlone(browser, FOLDED, true);
  const { page } = solo;
  await page.getByRole("button", { name: "Skip", exact: true }).tap();
  const menu = page.getByRole("button", { name: /^Menu/ });
  await menu.tap();
  await page.getByRole("button", { name: "Pause" }).tap();
  await expect(page.locator(".solo-coach")).toContainText("Paused");
  await page.getByRole("button", { name: "Resume" }).tap();
  await expect(page.locator(".solo-coach")).not.toContainText("Paused");
  await menu.tap();
  await page.getByRole("button", { name: "Settings" }).tap();
  await expect(page.getByRole("group", { name: "Computer speed" })).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  if (!(await page.getByRole("button", { name: "Sort the discards" }).isVisible())) await menu.tap();
  await page.getByRole("button", { name: "Sort the discards" }).tap();
  await expect(page.locator(".minipond--sheet")).toBeInViewport({ ratio: 0.95 });
  await finish(solo);
});

/** Nothing in the shop is cut off, laid over anything else, or has to be scrolled to. */
async function shopFits(page: Page, what: string): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const spills: string[] = [];
          const goods = document.querySelector(".solo-shop__goods")!;
          if (goods.scrollHeight > goods.clientHeight + 1) spills.push(`goods ${goods.scrollHeight} in ${goods.clientHeight}`);
          for (const el of document.querySelectorAll(".solo-shop--open .offer__detail, .solo-shop--strip .offer__text")) if (el.scrollHeight > el.clientHeight + 1) spills.push(`words ${el.scrollHeight} in ${el.clientHeight}`);
          for (const [inner, outer] of [
            [".offer :is(.offer__zh, .offer__name, .offer__detail, .fitting > *, .shop__buy, .shop__bought)", ".offer"],
            [".solo-shop__laid .tile, .solo-shop__worth", ".solo-shop__laid"],
            [".solo-shop__head > *, .solo-shop__foot > *", ".solo-shop"],
          ]) {
            for (const el of document.querySelectorAll(inner)) {
              const a = el.getBoundingClientRect();
              const b = el.closest(outer)!.getBoundingClientRect();
              if (a.width > 0 && (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1)) spills.push(`${el.className} out of ${outer}`);
            }
          }
          return [...new Set(spills)];
        }),
      { message: `the shop, ${what}` },
    )
    .toEqual([]);
}

test("a cleared round's shop has the one screen to itself, open or folded, and tries what is for sale on a hand that was won", async ({ browser }) => {
  const solo = await playAlone(browser, LYING, true);
  const { page } = solo;
  const won = (round: number, handNumber: number, concealed: string, more: View = {}): View => ({
    round,
    handNumber,
    concealed: concealed.split(" ").map((code, i) => tile(code, 60 + i)),
    melds: [],
    flowers: [],
    winningTile: concealed.split(" ").at(-1),
    seat: 0,
    dealer: 1,
    roundWind: "ww",
    selfDrawn: false,
    robbingKong: false,
    onKongReplacement: false,
    onLastTile: false,
    ...more,
  });
  const wonHands = [
    // As much as can be laid down: three kongs and most of the flowers.
    won(3, 2, "m1 m2 m3 p9 p9", {
      melds: [meld("kong", ["dr", "dr", "dr", "dr"], 41), meld("kong", ["s5", "s5", "s5", "s5"], 42), meld("kong", ["p5", "p5", "p5", "p5"], 43)],
      flowers: ["f1", "f2", "f5", "f6", "f7", "f8"].map((code, i) => tile(code, 90 + i)),
    }),
    won(4, 2, "m1 m2 m3 p4 p5 p6 p7 p8 p9 s2 s3 s4 dw dw"),
  ];
  // Playing a round out takes minutes: the page is shown the table with it just cleared.
  const show = await told(page);
  const terms = { chips: 0, luck: 0, offers: 0, discount: 0 };
  const cleared = (run: View) => (real: View) => ({
    phase: "gameOver",
    run: {
      ...real.run,
      round: 4,
      status: "cleared",
      purse: 138,
      charm: "cutter",
      gems: 1,
      terms,
      rerollCost: 10,
      offers: ["dragons", "heavyHand", "pearl"],
      upgrades: ["redDragon"],
      wonHands,
      parlor: { talk: [0, 41, 1], rebuilt: {}, openFor: 12_000 },
      ...run,
    },
  });
  show(cleared({}));
  const shop = page.getByRole("region", { name: "Shop", exact: true });
  await expect(shop).toHaveCount(1);
  // All chows, nothing claimed and no flowers, and then the pair of dragons, twice over.
  const lantern = shop.locator(".offer").filter({ hasText: "Lantern Festival" });
  await expect(lantern).toContainText("This hand would go from 3 faan to 5.");
  await expect(lantern).toContainText("7 faan, paid at the limit of 5+2 Lantern Festival, +2 Dragon Court");
  await expect(shop.locator(".offer").filter({ hasText: "Heavy Hand" })).toContainText("3 faan, no change");
  await shop.getByRole("button", { name: "Round 3, hand 2" }).tap();
  await expect(shop.getByRole("button", { name: "Round 3, hand 2" })).toHaveAttribute("aria-pressed", "true");
  await expect(lantern).toContainText("paid at the limit of 5");

  const sizes = [LYING, UPRIGHT, FOLDED, FOLDED_SHORT];
  const fullest = cleared({ charm: "eye", round: 7, boss: "iron", offers: ["dragons", "heavyHand", "goodName", "stones", "oneSuit"] });
  for (const [name, offers, change] of [["three", 3, cleared({})], ["five", 5, fullest]] as const) {
    show(change);
    await expect(shop.getByRole("button", { name: /^Buy / })).toHaveCount(offers);
    for (const viewport of sizes) {
      await page.setViewportSize(viewport);
      await expect(page.locator(viewport.height < 500 ? ".solo-shop--strip" : ".solo-shop--open")).toBeVisible();
      await shopFits(page, `${name} at ${viewport.width}×${viewport.height}`);
      for (const button of await shop.getByRole("button", { name: /^(Buy|See other|Sell|Round summary|Start round)/ }).all()) await expect(button).toBeInViewport({ ratio: 0.95 });
      if (viewport.height !== LYING.height) await expect(page.getByRole("log", { name: /Around the parlor/ })).toBeInViewport({ ratio: 0.9 });
      await picture(page, `shop-${name}-${viewport.height}`);
      // In the largest text there is some scrolling to do, but never for a button.
      await page.evaluate(() => void (document.documentElement.dataset.text = "130"));
      for (const button of await shop.getByRole("button", { name: /^(Buy|Start round)/ }).all()) await expect(button).toBeInViewport({ ratio: 0.9 });
      await page.evaluate(() => void delete document.documentElement.dataset.text);
    }
  }
  await expect(page.getByText("Next, the boss")).toBeInViewport();

  // The menu is the table's own, opening inwards from the corner it has here.
  for (const viewport of [LYING, FOLDED, FOLDED_SHORT]) {
    await page.setViewportSize(viewport);
    await shop.getByRole("button", { name: /^Menu/ }).tap();
    await expect(page.locator(".corner-menu__panel")).toBeInViewport({ ratio: 1 });
    await shop.getByRole("button", { name: /^Menu/ }).tap();
    await expect(page.locator(".corner-menu__panel")).toHaveCount(0);
  }

  // Folded and opened again, the hand that was picked is still the one laid out, and what is being sold back still is.
  await page.setViewportSize(LYING);
  await expect(shop.getByRole("button", { name: "Round 3, hand 2" })).toHaveAttribute("aria-pressed", "true");
  await shop.getByRole("button", { name: "Sell…" }).tap();
  await page.setViewportSize(FOLDED);
  await expect(shop.getByRole("button", { name: "Sell Red Lantern for 20 chips" })).toBeInViewport({ ratio: 1 });

  // The round's own account is a tap away, and so is the way back; the table under them both is out of reach meanwhile.
  await expect(page.locator(".phone__hand")).toBeHidden();
  for (const viewport of [FOLDED, LYING]) {
    await page.setViewportSize(viewport);
    await shop.getByRole("button", { name: "Round summary" }).tap();
    await expect(shop).toHaveCount(0);
    await expect(page.locator('[aria-label="Round summary"]')).toHaveCount(1);
    await page.getByRole("button", { name: "Go to the shop" }).tap();
    await expect(shop).toHaveCount(1);
  }

  // Before a hand is won there is nothing to try anything on, and it says so.
  show(cleared({ wonHands: [], upgrades: [] }));
  await expect(shop.getByText(/^Win a hand, and the next shop shows/)).toBeInViewport();
  await shopFits(page, "with nothing won");
  await expect(shop.locator(".fitting")).toHaveCount(0);

  await page.unrouteAll({ behavior: "wait" });
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.endsWith(".solo")) localStorage.setItem(key, "worn out");
  });
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Set up the table" })).toBeEnabled();
  await solo.context.close();
});
