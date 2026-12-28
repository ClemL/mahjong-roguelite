import { expect, test } from "@playwright/test";
import { PHONE_LANDSCAPE, TABLET, choosePerk, expectNoSidewaysScroll, finish, gather, settleHand, startRun } from "./helpers";

test("the phone stretches its hand, takes a tile back and is paused, and the run can be given up", async ({ browser }) => {
  // The tablet's look is the table's, and the phone takes it up as it sits down.
  const tableLook = { theme: "midnight", suits: "classic", tiles: "western", body: "bone", backs: "crimson", rev: 2 };
  const { table, kris } = await gather(browser, {
    tabletOptions: { stored: { "hk-mahjong.appearance": JSON.stringify(tableLook) } },
    phoneOptions: { stored: { "hk-mahjong.hand-stretch": "on" } },
  });
  await startRun(table.page, kris.page);
  await expect(kris.page.getByText("Your turn — discard a tile.")).toBeVisible();
  await expect
    .poll(() => kris.page.evaluate(() => ({ ...document.documentElement.dataset })))
    .toMatchObject({ theme: "midnight", suits: "classic", tiles: "western", body: "bone", backs: "crimson" });

  // Stretched, the hand runs from one edge of the screen to the other.
  await kris.page.getByRole("button", { name: /Hand hidden/ }).tap();
  const tiles = kris.page.locator(".phone__hand .tile");
  await expect(tiles).toHaveCount(14);
  // Measured once the tile just drawn has settled into the hand.
  const right = async () => {
    const box = (await tiles.last().boundingBox())!;
    return box.x + box.width;
  };
  await expect.poll(right).toBeGreaterThanOrEqual(PHONE_LANDSCAPE.width - 6);
  await expect.poll(async () => (await tiles.first().boundingBox())!.x).toBeLessThanOrEqual(6);
  await expectNoSidewaysScroll(kris.page);
  // Keep awake and full screen live in the phone's settings, not on its bar.
  await expect(kris.page.locator(".phone__bar").getByRole("button", { name: /awake|full screen/i })).toHaveCount(0);
  await kris.page.getByRole("button", { name: /Settings/ }).first().tap();
  await expect(kris.page.getByRole("switch", { name: "Keep awake" })).toBeVisible();
  await expect(kris.page.getByRole("switch", { name: "Full screen" })).toBeVisible();
  // The assists are on without anyone having asked for them.
  for (const name of ["Set hints", "Helper", "Take back"]) {
    await expect(kris.page.getByRole("switch", { name })).toHaveAttribute("aria-checked", "true");
  }
  await kris.page.getByRole("button", { name: "Close" }).first().tap();
  await expect(kris.page.getByRole("switch", { name: "Keep awake" })).toHaveCount(0);

  // A tile thrown can be taken back in the moment after, and the table waits for it.
  const thrown = tiles.first();
  await settleHand(kris.page);
  await thrown.tap();
  // The very first touch of a hand just turned up counts: nothing slides out from under it.
  await expect(kris.page.locator(".tile--armed")).toHaveCount(1);
  await thrown.tap();
  await expect(tiles).toHaveCount(13);
  // Up beside the flowers and open sets, away from the hand and the buttons for the next move.
  const takeBack = kris.page.getByRole("button", { name: /^Take back/ });
  await expect(kris.page.locator(".phone__melds").getByRole("button", { name: /^Take back/ })).toBeVisible();
  await takeBack.tap();
  await expect(tiles).toHaveCount(14);
  await expect(kris.page.getByText("Your turn — discard a tile.")).toBeVisible();
  await expect(table.page.locator('.discards[data-seat="0"] .tile')).toHaveCount(0);

  // The table pauses the hand: the felt says so, and the phone can throw nothing until it resumes.
  await table.page.getByRole("button", { name: "Pause" }).first().click();
  await expect(table.page.locator(".felt__paused")).toBeVisible();
  await expect(kris.page.getByText("Paused. Press Resume on the tablet to carry on.")).toBeVisible();
  await expect(tiles.first()).toHaveAttribute("aria-disabled", "true");
  // Tapped anyway, twice, as a discard would be: nothing leaves the hand.
  await tiles.first().tap({ force: true });
  await tiles.first().tap({ force: true });
  await kris.page.waitForTimeout(500);
  await expect(tiles).toHaveCount(14);
  await table.page.getByRole("button", { name: "Resume" }).first().click();
  await expect(table.page.locator(".felt__paused")).toHaveCount(0);
  await expect(kris.page.getByText("Your turn — discard a tile.")).toBeVisible();

  // The phone's settings scroll under their heading, with nothing showing above it.
  await kris.page.getByRole("button", { name: "Settings" }).first().tap();
  const drawer = kris.page.locator(".drawer");
  await expect(drawer).toBeVisible();
  const gap = await drawer.evaluate((el) => {
    el.scrollTop = 200;
    return el.querySelector(".drawer__head")!.getBoundingClientRect().top - el.getBoundingClientRect().top;
  });
  expect(gap).toBeLessThanOrEqual(0.5);
  await kris.page.getByRole("button", { name: "Close" }).tap();

  // Giving the run up goes straight to the round's summary, on both screens.
  table.page.once("dialog", (dialog) => void dialog.accept());
  await table.page.getByRole("button", { name: "Give up run" }).first().click();
  const sheet = table.page.getByRole("dialog", { name: "Round summary" });
  await expect(sheet.getByRole("heading", { name: "Run given up" })).toBeVisible();
  await expect(table.page.getByRole("button", { name: "Give up run" })).toHaveCount(0);
  const summary = kris.page.getByRole("region", { name: "Round summary" });
  await expect(summary).toContainText("Run given up");
  // Kept in the regular database: one run started, none won.
  await expect(summary.locator("dl.progress")).toContainText(/Runs\s*1/);

  // The scores leave as a picture: saved, where there is no share sheet to hand it to.
  const saved = table.page.waitForEvent("download");
  await sheet.getByRole("button", { name: "Share scores" }).click();
  const picture = await saved;
  expect(picture.suggestedFilename()).toMatch(/^mahjong-round-1-\d{8}_\d{4}\.png$/);
  await expect(sheet.getByRole("button", { name: "Image saved" })).toBeVisible();
  if (process.env.SCORE_CARD_OUT) await picture.saveAs(process.env.SCORE_CARD_OUT);

  // On a screen too short for them, the final scores scroll under a heading
  // that stays put with New run and Share scores in it, and the card's
  // see-through colour runs the full length of the card.
  await table.page.setViewportSize({ width: TABLET.width, height: 460 });
  const short = await sheet.evaluate((card) => {
    const body = card.querySelector<HTMLElement>(".game-over__body")!;
    const overflowing = body.scrollHeight > body.clientHeight;
    body.scrollTop = body.scrollHeight;
    const head = card.querySelector(".result-sheet__head")!.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    return {
      overflowing,
      headInView: head.top >= box.top && head.bottom <= box.bottom && head.top >= 0,
      cardFits: box.bottom <= innerHeight,
      content: card.scrollHeight,
      backing: parseFloat(getComputedStyle(card, "::before").height),
    };
  });
  expect(short.overflowing).toBe(true);
  expect(short.headInView).toBe(true);
  expect(short.cardFits).toBe(true);
  expect(short.backing).toBeGreaterThanOrEqual(short.content - 1);
  const again = sheet.getByRole("button", { name: "New run" });
  await expect(again).toBeInViewport();

  // Another run offers its own perks, and deals the same two devices back in at round 1.
  await table.page.setViewportSize(TABLET);
  await again.click();
  await choosePerk(table.page);
  await expect(table.page.getByRole("region", { name: "Round", exact: true })).toContainText("Round 1 of 8 · hand 1");
  await expect(kris.page.locator(".phone__hand")).toBeVisible();
  await finish(table, kris);
});

test("a foldable keeps everyone's discards beside the hand, a phone swipes right for them, and the table names each throw", async ({
  browser,
}) => {
  const FOLDABLE = { width: 930, height: 780 };
  // The table's sound on, discards announced in English at normal speed, and
  // its voice swapped for one that writes down what it is asked to say.
  // Sorting the discards is one of the helper's assists.
  const { table, kris } = await gather(browser, {
    phone: FOLDABLE,
    phoneOptions: { stored: { "hk-mahjong.ponds": "on" } },
    tabletOptions: {
      stored: { "hk-mahjong.muted": "0", "hk-mahjong.announce": "normal", "hk-mahjong.speech-language": "english" },
    },
  });
  await table.page.addInitScript(() => {
    const said: { text: string; rate: number }[] = [];
    (window as unknown as { said: typeof said }).said = said;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speaking: false,
        pending: false,
        getVoices: () => [],
        cancel: () => {},
        speak: (u: SpeechSynthesisUtterance) => said.push({ text: u.text, rate: u.rate }),
      },
    });
  });
  await table.page.reload();
  await startRun(table.page, kris.page);
  await expect(kris.page.getByText("Your turn — discard a tile.")).toBeVisible();

  // Opened out, the discards sit in the middle right, between the header and the hand.
  const ponds = (page: typeof kris.page) => page.getByRole("region", { name: "Everyone's discards" });
  await expect(ponds(kris.page)).toBeVisible();
  const box = (await ponds(kris.page).boundingBox())!;
  const bar = (await kris.page.locator(".phone__bar").boundingBox())!;
  const hand = (await kris.page.locator(".phone__hand").boundingBox())!;
  expect(box.x).toBeGreaterThan(FOLDABLE.width / 2);
  expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  expect(box.y + box.height).toBeLessThanOrEqual(hand.y);
  await expect(kris.page.getByRole("button", { name: "Show everyone's discards" })).toHaveCount(0);

  // Folded, a phone keeps them out of the way until a swipe right across the middle.
  await kris.page.setViewportSize(PHONE_LANDSCAPE);
  await expect(ponds(kris.page)).toHaveCount(0);
  const middle = (await kris.page.locator(".phone__controls").boundingBox())!;
  const sweep = async (from: number, to: number) => {
    const y = middle.y + middle.height / 2;
    await kris.page.mouse.move(from, y);
    await kris.page.mouse.down();
    for (let step = 1; step <= 8; step++) await kris.page.mouse.move(from + ((to - from) * step) / 8, y + 3);
    await kris.page.mouse.up();
  };
  await sweep(middle.x + 60, middle.x + 260);
  await expect(ponds(kris.page)).toBeVisible();
  // A screen of its own under the header, its four rows sharing the height.
  const sheet = (await ponds(kris.page).boundingBox())!;
  const header = (await kris.page.locator(".phone__bar").boundingBox())!;
  expect(sheet.y).toBeGreaterThanOrEqual(header.y + header.height);
  expect(sheet.y + sheet.height).toBeGreaterThan(PHONE_LANDSCAPE.height - 20);
  const rows = await ponds(kris.page).locator(".minipond__row").evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().height),
  );
  expect(rows).toHaveLength(4);
  expect(Math.min(...rows) * 4, `rows: ${rows}`).toBeGreaterThan(sheet.height * 0.7);
  await kris.page.getByRole("button", { name: "By suit" }).click();
  await expect(kris.page.getByRole("button", { name: "By suit" })).toHaveAttribute("aria-pressed", "true");
  await kris.page.getByRole("button", { name: "By tile" }).click();
  await expect(ponds(kris.page).locator(".minipond__name")).toHaveText(["Characters", "Dots", "Bamboo", "Honours"]);
  await sweep(middle.x + 300, middle.x + 100);
  await expect(ponds(kris.page)).toHaveCount(0);

  // Two swipes right go past the discards to the objectives and achievements; two
  // swipes left come back to the hand.
  const summary = kris.page.getByRole("region", { name: "Objectives, chips and achievements" });
  await sweep(middle.x + 60, middle.x + 260);
  await sweep(middle.x + 60, middle.x + 260);
  await expect(summary).toBeVisible();
  await expect(summary.getByText(/Your achievements · 0 of 16/)).toBeVisible();
  await sweep(middle.x + 300, middle.x + 100);
  await expect(ponds(kris.page)).toBeVisible();
  await sweep(middle.x + 300, middle.x + 100);
  await expect(ponds(kris.page)).toHaveCount(0);
  await expect(summary).toHaveCount(0);

  await kris.page.getByRole("button", { name: "Show everyone's discards" }).click();
  await ponds(kris.page).getByRole("button", { name: "As thrown" }).click();

  // Opened out again, a throw shows in the player's own pond, ringed as the newest.
  await kris.page.setViewportSize(FOLDABLE);
  await kris.page.getByRole("button", { name: /Hand hidden/ }).tap();
  const live = kris.page.locator(".phone__hand [data-tile-id]:not([aria-disabled])");
  const tile = live.first();
  await expect(tile).toBeVisible();
  await settleHand(kris.page);
  await tile.tap();
  await expect(kris.page.getByRole("status").filter({ hasText: /^Discard / })).toBeVisible();
  const thrown = await tile.getAttribute("title");
  await tile.tap();
  // Or the space it left, if a computer seat claimed it before the next poll.
  await expect(ponds(kris.page).locator(".minipond__row--mine").locator(".minipond__tile, .minipond__gap")).toHaveCount(1);
  await expect(ponds(kris.page).locator(".minipond__tile--newest")).toHaveCount(1);

  // The table says the tile aloud by its English name, a wind by its direction alone.
  await expect
    .poll(() => table.page.evaluate(() => (window as unknown as { said: { text: string; rate: number }[] }).said))
    .toContainEqual({ text: thrown!.replace(/ Wind$/, ""), rate: 1 });

  await finish(table, kris);
});
