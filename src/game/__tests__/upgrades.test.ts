import { describe, expect, it } from "vitest";
import { createGame, discard, selfDrawScore, startHand } from "../engine";
import { DEFAULT_RULES } from "../rules";
import { type WinContext, scoreHand } from "../scoring";
import { findSets } from "../sets";
import type { Tile, TileCode } from "../tiles";
import { FIRST_OFFER_MAX, SHOP_OFFERS, UPGRADES, UPGRADE_IDS, type UpgradeId, drawOffers, priceOf, rarityOdds } from "../upgrades";

const tiles = (codes: string): Tile[] => codes.split(" ").map((code, i) => ({ id: `${code}-${i}`, code }));

/** South, off a discard, with one flower that is not theirs: nothing scores but the tiles. */
function win(codes: string, upgrades: UpgradeId[], extra: Partial<WinContext> = {}) {
  const concealed = tiles(codes);
  return scoreHand({
    concealed,
    melds: [],
    flowers: tiles("f1"),
    winningTile: concealed.at(-1)!.code,
    seat: 1,
    dealer: 0,
    roundWind: "we",
    selfDrawn: false,
    robbingKong: false,
    onKongReplacement: false,
    onLastTile: false,
    config: DEFAULT_RULES,
    upgrades,
    ...extra,
  })!;
}

/** What one upgrade adds to a hand. */
const adds = (id: UpgradeId, codes: string, extra: Partial<WinContext> = {}) =>
  win(codes, [id], extra).faan - win(codes, [], extra).faan;

const MIXED = "m1 m2 m3 p4 p5 p6 p7 p7 p7 dr dr dr s5 s5";
const CHOWS = "m1 m2 m3 m4 m5 m6 p4 p5 p6 s1 s2 s3 p9 p9";

describe("upgrades", () => {
  it("pay for a set of the dragon they name and no other", () => {
    expect(adds("redDragon", MIXED)).toBe(3);
    expect(adds("greenDragon", MIXED)).toBe(0);
    expect(adds("whiteDragon", MIXED)).toBe(0);
    // The pair is worth one less.
    expect(adds("redDragon", "m1 m2 m3 p4 p5 p6 p7 p7 p7 s2 s3 s4 dr dr")).toBe(2);
    expect(adds("greenDragon", "m1 m2 m3 p4 p5 p6 p7 p7 p7 s2 s3 s4 dr dr")).toBe(0);
  });

  it("pay once for a suit however many sets of it there are, and not for its pair", () => {
    expect(adds("dots", MIXED)).toBe(1);
    expect(adds("characters", MIXED)).toBe(1);
    expect(adds("bamboo", MIXED)).toBe(0);
  });

  it("pay for each set of winds or of 1s and 9s, whichever they are", () => {
    // West and North are neither South's own wind nor the round's.
    const hand = "ww ww ww wn wn wn m1 m1 m1 p9 p9 p9 s5 s5";
    expect(adds("winds", hand)).toBe(4);
    expect(adds("winds", "m1 m2 m3 p4 p5 p6 p7 p7 p7 s2 s3 s4 wn wn")).toBe(1);
    expect(adds("ends", hand)).toBe(2);
    // A chow with a 1 in it is not a set of 1s.
    expect(adds("ends", CHOWS)).toBe(0);
  });

  it("pay for how the hand was won", () => {
    expect(adds("allChows", CHOWS)).toBe(1);
    expect(adds("allChows", MIXED)).toBe(0);
    expect(adds("selfDraw", MIXED, { selfDrawn: true })).toBe(1);
    expect(adds("selfDraw", MIXED)).toBe(0);
    expect(adds("east", MIXED)).toBe(0);
    expect(adds("east", MIXED, { dealer: 1 })).toBe(1);
    expect(adds("flowers", MIXED)).toBe(0);
    expect(adds("flowers", MIXED, { flowers: tiles("f1 f3") })).toBe(1);
    expect(adds("concealed", MIXED)).toBe(1);
    const claimed = [{ type: "kong" as const, tiles: tiles("p7 p7 p7 p7"), concealed: false }];
    const rest = "m1 m2 m3 p4 p5 p6 dr dr dr s5 s5";
    expect(adds("concealed", rest, { melds: claimed })).toBe(0);
    expect(adds("kong", rest, { melds: claimed })).toBe(3);
    expect(adds("kong", MIXED)).toBe(1);
    expect(adds("kong", CHOWS)).toBe(0);
  });

  it("pay more for the rare ones", () => {
    expect(adds("dragons", "dr dr dr dg dg dg m1 m2 m3 p4 p5 p6 s5 s5")).toBe(6);
    expect(adds("dragons", "dr dr dr dg dg dg m1 m2 m3 p4 p5 p6 dw dw")).toBe(8);
    expect(adds("dragons", CHOWS)).toBe(0);
    const pungs = "m1 m1 m1 p4 p4 p4 s7 s7 s7 ww ww ww s5 s5";
    expect(adds("stones", pungs)).toBe(2);
    expect(adds("stones", MIXED)).toBe(2);
    expect(adds("stones", CHOWS)).toBe(0);
    // The pair may be of the suit the sets leave out, and winds and dragons are of none.
    expect(adds("oneSuit", "m1 m2 m3 m4 m5 m6 m7 m7 m7 ww ww ww dr dr")).toBe(2);
    expect(adds("oneSuit", MIXED)).toBe(2);
    expect(adds("oneSuit", CHOWS)).toBe(0);
    expect(adds("bloom", MIXED, { flowers: tiles("f1 f3 f5 f6 f7") })).toBe(2);
    expect(adds("bloom", MIXED)).toBe(0);
    expect(adds("pearl", MIXED)).toBe(1);
    expect(adds("moon", MIXED, { selfDrawn: true })).toBe(2);
    expect(adds("moon", MIXED)).toBe(0);
    expect(adds("throne", MIXED, { dealer: 1 })).toBe(2);
    expect(adds("throne", MIXED)).toBe(0);
  });

  it("pay for the middle tiles, the claimed sets, the two ends and the three suits", () => {
    const middles = "m4 m4 m4 p6 p6 p6 s7 s7 s7 p1 p2 p3 s5 s5";
    expect(adds("middles", middles)).toBe(2);
    expect(adds("middles", MIXED)).toBe(0);
    expect(adds("ladder", "m1 m2 m3 p7 p8 p9 s2 s3 s4 dr dr dr s5 s5")).toBe(1);
    expect(adds("ladder", CHOWS)).toBe(0);
    expect(adds("threeSuits", CHOWS)).toBe(1);
    expect(adds("threeSuits", MIXED)).toBe(0);
    const claim = (codes: string) => ({ type: "chow" as const, tiles: tiles(codes), concealed: false });
    const three = [claim("m1 m2 m3"), claim("p4 p5 p6"), claim("s1 s2 s3")];
    expect(adds("openHouse", "p7 p7 p7 s5 s5", { melds: three })).toBe(1);
    expect(adds("openHouse", "s1 s2 s3 p7 p7 p7 s5 s5", { melds: three.slice(0, 2) })).toBe(0);
  });

  it("pay for no flowers, for somebody’s discard, for twin chows, and for each empty chair", () => {
    expect(adds("bare", MIXED, { flowers: [] })).toBe(1);
    expect(adds("bare", MIXED)).toBe(0);
    expect(adds("thanks", MIXED)).toBe(1);
    expect(adds("thanks", MIXED, { selfDrawn: true })).toBe(0);
    expect(adds("twins", "m1 m1 m2 m2 m3 m3 p4 p5 p6 dr dr dr s5 s5")).toBe(2);
    // The same run in two suits is not two alike.
    expect(adds("twins", "m1 m2 m3 p1 p2 p3 p4 p5 p6 dr dr dr s5 s5")).toBe(0);
    expect(adds("chairs", MIXED, { knockedOut: 2 })).toBe(4);
    expect(adds("chairs", MIXED)).toBe(0);
    expect(adds("mountain", MIXED)).toBe(2);
    expect(adds("mountain", CHOWS)).toBe(0);
  });

  it("are counted when choosing how to read a hand that splits two ways", () => {
    // Three chows or three pungs: with Bookends the pung of 1s is worth more.
    const split = "m1 m1 m1 m2 m2 m2 m3 m3 m3 p4 p5 p6 s5 s5";
    expect(win(split, []).patterns.map((p) => p.key)).toContain("allChows");
    const read = win(split, ["ends"]);
    expect(read.faan).toBe(win(split, []).faan);
    expect(adds("ends", split) + adds("allChows", split)).toBe(1);
  });

  it("are named in the ledger, stay under the limit, and change nothing for a hand that meets none", () => {
    expect(win(MIXED, ["redDragon"]).patterns).toContainEqual({
      key: "upgrade:redDragon",
      chinese: "紅中",
      name: "Red Lantern (upgrade)",
      faan: 3,
    });
    expect(win(MIXED, [...UPGRADE_IDS]).scoredFaan).toBeLessThanOrEqual(DEFAULT_RULES.limitFaan);
    expect(win(MIXED, ["greenDragon"])).toEqual(win(MIXED, []));
  });

  it("let a hand of no faan at all go out, and only the player's", () => {
    const bare = "m1 m1 m1 p4 p5 p6 p7 p8 p9 s2 s3 s4 s5 s5";
    for (const seat of [0, 1] as const) {
      const state = createGame({ seed: 3, upgrades: ["ends"], config: { ...DEFAULT_RULES, minFaan: 3 } });
      state.turn = seat;
      state.dealer = 2;
      state.players[seat].hand = tiles(bare);
      state.players[seat].flowers = tiles("f3");
      state.drawnTileId = state.players[seat].hand[13].id;
      state.config.minFaan = 0;
      const patterns = selfDrawScore(state, seat)!.patterns.map((p) => p.key);
      expect(patterns.includes("upgrade:ends")).toBe(seat === 0);
    }
  });

  it("come along from hand to hand", () => {
    let state = createGame({ seed: 3, upgrades: ["dots"] });
    state = discard(state, 0, state.players[0].hand[0].id);
    expect(startHand(state).upgrades).toEqual(["dots"]);
  });

  it("show in the set hints where a triplet earns them", () => {
    const value = (codes: string, owned: UpgradeId[]) => findSets(tiles(codes), "ws", "we", DEFAULT_RULES, owned)[0].faan;
    expect(value("dr dr dr", [])).toBe(1);
    expect(value("dr dr dr", ["redDragon"])).toBe(4);
    expect(value("ww ww ww", ["winds"])).toBe(2);
    expect(value("m1 m2 m3", ["ends", "characters"])).toBe(0);
  });
});

describe("the shop's stock", () => {
  it("is the same for the same run and round, and never something already owned", () => {
    const owned: UpgradeId[] = ["redDragon", "dots"];
    for (let seed = 0; seed < 50; seed += 1) {
      const offers = drawOffers(seed, 2, owned);
      expect(offers).toEqual(drawOffers(seed, 2, owned));
      expect(new Set(offers).size).toBe(SHOP_OFFERS);
      expect(offers.some((id) => owned.includes(id))).toBe(false);
    }
  });

  it("runs out rather than repeating", () => {
    expect(drawOffers(1, 9, UPGRADE_IDS.slice(1))).toEqual([UPGRADE_IDS[0]]);
    expect(drawOffers(1, 9, UPGRADE_IDS)).toEqual([]);
  });

  it("always has something the chips of one round could buy, whatever the luck", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const [first] = drawOffers(seed, 1, [], { luck: 4, offers: 1 });
      expect(UPGRADES[first].rarity).toBe("common");
      expect(UPGRADES[first].price).toBeLessThanOrEqual(FIRST_OFFER_MAX);
    }
  });

  it("has more that is rare with more luck, close to the odds it states, and more altogether with more places", () => {
    const share = (luck: number) => {
      // Past the first place, which is always common.
      const drawn = Array.from({ length: 3000 }, (_, seed) => drawOffers(seed * 7919, 1, [], { luck, offers: 0 })[1]);
      const of = (rarity: string) => (100 * drawn.filter((id) => UPGRADES[id].rarity === rarity).length) / drawn.length;
      return { rare: of("rare"), legendary: of("legendary") };
    };
    for (const luck of [0, 4]) {
      const odds = rarityOdds(luck);
      expect(odds.common + odds.rare + odds.legendary).toBe(100);
      expect(Math.abs(share(luck).rare - odds.rare)).toBeLessThan(3);
      expect(Math.abs(share(luck).legendary - odds.legendary)).toBeLessThan(2);
    }
    expect(drawOffers(1, 1, [], { luck: 0, offers: 1 })).toHaveLength(SHOP_OFFERS + 1);
  });

  it("takes a discount off in whole chips", () => {
    expect(priceOf("redDragon")).toBe(40);
    expect(priceOf("redDragon", 10)).toBe(36);
    expect(priceOf("pearl", 10)).toBe(135);
    expect(priceOf("bloom", 15)).toBe(94);
  });
});
