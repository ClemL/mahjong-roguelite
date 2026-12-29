/**
 * What the shop between rounds sells: small upgrades for the run, most of them
 * adding faan to a win that meets its condition, the rest helping with the
 * objectives, which is what a run fails on once it wins hands big enough.
 *
 * The first kind only ever add to a hand that is already complete, and all are the
 * player's alone. The extra faan is faan like any other: it counts towards the
 * minimum, the limit, the payout and the objectives.
 */
import type { ObjectiveKind } from "./objectives";
import { NO_PERKS, type Perks } from "./perks";
import { createRng } from "./rng";
import { DRAGONS, SUITS, type Suit, type TileCode, WINDS, isTerminal, suitOf } from "./tiles";

export const UPGRADE_IDS = [
  "redDragon",
  "greenDragon",
  "whiteDragon",
  "winds",
  "ends",
  "characters",
  "dots",
  "bamboo",
  "allChows",
  "kong",
  "selfDraw",
  "concealed",
  "flowers",
  "east",
  "middles",
  "openHouse",
  "bare",
  "ladder",
  "thanks",
  "threeSuits",
  "dragons",
  "stones",
  "oneSuit",
  "bloom",
  "twins",
  "chairs",
  "shrine",
  "heavyHand",
  "crossing",
  "abacus",
  "goodName",
  "pearl",
  "moon",
  "throne",
  "mountain",
  "grace",
] as const;

export type UpgradeId = (typeof UPGRADE_IDS)[number];

/** How seldom the shop has it, which is also how strong it is and what it costs. */
export type Rarity = "common" | "rare" | "legendary";

/** A winning hand, as far as an upgrade asks about it. */
export interface UpgradeHand {
  /** Every set it went out with. Empty for a hand not made of sets, such as seven pairs. */
  sets: { type: "chow" | "pung" | "kong"; codes: TileCode[] }[];
  /** The tile its pair is of. Null for the same hands. */
  pair: TileCode | null;
  /** Nothing in it was claimed. */
  concealed: boolean;
  /** Sets claimed from discards, or added to into kongs. */
  claimed: number;
  /** Players knocked out before it was won. */
  knockedOut: number;
  selfDrawn: boolean;
  flowers: number;
  east: boolean;
}

/** What the player has done this round, as far as an upgrade counts it again. */
export interface RoundTally {
  wins: number;
  selfDrawn: number;
  eastWins: number;
  /** Sets claimed off a discard, or kongs declared. */
  chows: number;
  pungs: number;
  kongs: number;
  honors: number;
}

export interface Upgrade {
  id: UpgradeId;
  chinese: string;
  name: string;
  /** What it does, in full. */
  detail: string;
  rarity: Rarity;
  /** In chips, before any discount. */
  price: number;
  /** Faan it adds to this hand. */
  faan: (hand: UpgradeHand) => number;
  /** Whether a triplet of this tile earns it, for the ones paid by the triplet: what the set hints read. */
  triplet?: (code: TileCode) => boolean;
  /** Faan for each of those. One if left out. */
  each?: number;
  /** What it adds to where an objective of these kinds stands. */
  helps?: Partial<Record<ObjectiveKind, (tally: RoundTally) => number>>;
  /** Objectives it lets one round be cleared without, before it is used up. */
  misses?: number;
}

/** So much faan for each triplet, or kong, of a tile that counts. */
function perTriplet(triplet: (code: TileCode) => boolean, each = 1): Pick<Upgrade, "faan" | "triplet" | "each"> {
  return { triplet, each, faan: (hand) => each * hand.sets.filter((s) => s.type !== "chow" && triplet(s.codes[0])).length };
}

/** The same for Winds or Dragons, which are hard to get three of: so much a triplet, and one less for the pair. */
function perHonor(counts: (code: TileCode) => boolean, each: number): Pick<Upgrade, "faan" | "triplet" | "each"> {
  const sets = perTriplet(counts, each);
  return { ...sets, faan: (hand) => sets.faan(hand) + (hand.pair && counts(hand.pair) ? each - 1 : 0) };
}

const once = (when: (hand: UpgradeHand) => boolean) => (hand: UpgradeHand) => (when(hand) ? 1 : 0);
const twice = (when: (hand: UpgradeHand) => boolean) => (hand: UpgradeHand) => (when(hand) ? 2 : 0);
const none = () => 0;
const triplets = (tally: RoundTally) => tally.pungs + tally.kongs;
const setOf = (suit: Suit) => once((hand) => hand.sets.some((s) => suitOf(s.codes[0]) === suit));

/** Each chow as its lowest tile, which is all that tells it from another. */
const chowsOf = (hand: UpgradeHand) => hand.sets.filter((s) => s.type === "chow").map((s) => [...s.codes].sort()[0]);
const startsAt = (hand: UpgradeHand, rank: string) => chowsOf(hand).some((code) => code[1] === rank);

/** Claimed sets that Open House asks for. */
export const OPEN_HOUSE_SETS = 3;

/** Chips each win counts for, over what it paid, with Lucky Abacus. */
export const ABACUS_CHIPS = 10;

/** Flowers and seasons, together, that Flower Basket asks for. */
export const BASKET_FLOWERS = 2;

/**
 * Priced on the chips each brings in over a few hundred simulated rounds: a set
 * of one suit is in most hands, so it costs more than a common one otherwise
 * would, and a kong is in few, so it pays more. The README has the figures.
 */
export const UPGRADES: Record<UpgradeId, Upgrade> = Object.fromEntries(
  (
    [
      { id: "redDragon", chinese: "紅中", name: "Red Lantern", rarity: "common", price: 40, detail: "+3 faan for a set of Red Dragons, or +2 for the pair", ...perHonor((c) => c === DRAGONS[0], 3) },
      { id: "greenDragon", chinese: "發財", name: "Jade Seal", rarity: "common", price: 40, detail: "+3 faan for a set of Green Dragons, or +2 for the pair", ...perHonor((c) => c === DRAGONS[1], 3) },
      { id: "whiteDragon", chinese: "白板", name: "Blank Page", rarity: "common", price: 40, detail: "+3 faan for a set of White Dragons, or +2 for the pair", ...perHonor((c) => c === DRAGONS[2], 3) },
      { id: "winds", chinese: "風牌", name: "Weather Vane", rarity: "common", price: 50, detail: "+2 faan for each set of Winds, whichever wind it is, and +1 for a pair", ...perHonor((c) => WINDS.includes(c), 2) },
      { id: "ends", chinese: "幺九", name: "Bookends", rarity: "common", price: 50, detail: "+1 faan for each pung or kong of 1s or 9s", ...perTriplet(isTerminal) },
      { id: "characters", chinese: "萬子", name: "Ink Brush", rarity: "common", price: 110, detail: "+1 faan with a chow, pung or kong of Characters", faan: setOf("m") },
      { id: "dots", chinese: "筒子", name: "Loose Change", rarity: "common", price: 110, detail: "+1 faan with a chow, pung or kong of Dots", faan: setOf("p") },
      { id: "bamboo", chinese: "索子", name: "Bamboo Grove", rarity: "common", price: 110, detail: "+1 faan with a chow, pung or kong of Bamboo", faan: setOf("s") },
      { id: "allChows", chinese: "平糊", name: "Long River", rarity: "common", price: 50, detail: "+1 faan when all four sets are chows", faan: once((h) => h.sets.length === 4 && h.sets.every((s) => s.type === "chow")) },
      { id: "kong", chinese: "槓", name: "Fourth Wheel", rarity: "common", price: 40, detail: "+3 faan for each kong, or +1 for two pungs without one", faan: (h) => 3 * h.sets.filter((s) => s.type === "kong").length || (h.sets.filter((s) => s.type === "pung").length >= 2 ? 1 : 0) },
      { id: "selfDraw", chinese: "自摸", name: "Lucky Fingers", rarity: "common", price: 60, detail: "+1 faan when you draw the winning tile yourself", faan: once((h) => h.selfDrawn) },
      { id: "concealed", chinese: "門前清", name: "Closed Fan", rarity: "common", price: 60, detail: "+1 faan when you have claimed no set", faan: once((h) => h.concealed) },
      { id: "flowers", chinese: "花", name: "Flower Basket", rarity: "common", price: 60, detail: `+1 faan with ${BASKET_FLOWERS} or more flowers or seasons`, faan: once((h) => h.flowers >= BASKET_FLOWERS) },
      { id: "east", chinese: "莊家", name: "Morning Sun", rarity: "common", price: 50, detail: "+1 faan while you are East", faan: once((h) => h.east) },
      { id: "middles", chinese: "中張", name: "Middle Path", rarity: "common", price: 50, detail: "+1 faan for each pung or kong of 4s, 5s or 6s", ...perTriplet((c) => suitOf(c) !== null && "456".includes(c[1])) },
      { id: "openHouse", chinese: "開門", name: "Open House", rarity: "common", price: 50, detail: `+1 faan when you have claimed ${OPEN_HOUSE_SETS} or more sets`, faan: once((h) => h.claimed >= OPEN_HOUSE_SETS) },
      { id: "bare", chinese: "無花", name: "Bare Branch", rarity: "common", price: 50, detail: "+1 faan with no flowers or seasons", faan: once((h) => h.flowers === 0) },
      { id: "ladder", chinese: "老少", name: "Both Ends", rarity: "common", price: 40, detail: "+1 faan with a chow of 1-2-3 and a chow of 7-8-9, in any suits", faan: once((h) => startsAt(h, "1") && startsAt(h, "7")) },
      { id: "thanks", chinese: "多謝", name: "Much Obliged", rarity: "common", price: 80, detail: "+1 faan when you win on somebody’s discard", faan: once((h) => !h.selfDrawn) },
      { id: "threeSuits", chinese: "三國", name: "Three Kingdoms", rarity: "common", price: 60, detail: "+1 faan with a set of Characters, a set of Dots and a set of Bamboo", faan: once((h) => new Set(h.sets.map((s) => suitOf(s.codes[0])).filter(Boolean)).size === 3) },
      { id: "dragons", chinese: "三元", name: "Lantern Festival", rarity: "rare", price: 70, detail: "+3 faan for each set of Dragons, whichever dragon it is, and +2 for a pair", ...perHonor((c) => DRAGONS.includes(c), 3) },
      { id: "stones", chinese: "碰碰", name: "Stone Garden", rarity: "rare", price: 100, detail: "+2 faan with two or more pungs or kongs", faan: twice((h) => h.sets.filter((s) => s.type !== "chow").length >= 2) },
      { id: "oneSuit", chinese: "缺門", name: "Missing Ink", rarity: "rare", price: 110, detail: "+2 faan when your four sets leave out one suit or more", faan: twice((h) => h.sets.length === 4 && SUITS.some((suit) => h.sets.every((s) => suitOf(s.codes[0]) !== suit))) },
      { id: "bloom", chinese: "百花", name: "Hundred Flowers", rarity: "rare", price: 110, detail: "+1 faan for every two flowers or seasons", faan: (h) => Math.floor(h.flowers / 2) },
      { id: "twins", chinese: "雙龍", name: "Twin Dragons", rarity: "rare", price: 100, detail: "+2 faan with two chows exactly alike", faan: twice((h) => new Set(chowsOf(h)).size < chowsOf(h).length) },
      { id: "chairs", chinese: "空櫈", name: "Empty Chairs", rarity: "rare", price: 100, detail: "+2 faan for each opponent knocked out of the hand", faan: (h) => 2 * h.knockedOut },
      { id: "shrine", chinese: "神位", name: "Family Shrine", rarity: "common", price: 60, detail: "The objective for Winds or Dragons counts each set twice", faan: none, helps: { honors: (t) => t.honors } },
      { id: "heavyHand", chinese: "重手", name: "Heavy Hand", rarity: "common", price: 60, detail: "Objectives for sets, pungs or kongs count your pungs and kongs twice", faan: none, helps: { claims: triplets, pungs: triplets } },
      { id: "crossing", chinese: "過江", name: "River Crossing", rarity: "common", price: 60, detail: "Objectives for sets or chows count your chows twice", faan: none, helps: { claims: (t) => t.chows, chows: (t) => t.chows } },
      { id: "abacus", chinese: "算盤", name: "Lucky Abacus", rarity: "common", price: 60, detail: `Each win counts as ${ABACUS_CHIPS} more chips towards a chips objective`, faan: none, helps: { chips: (t) => ABACUS_CHIPS * t.wins } },
      { id: "goodName", chinese: "名聲", name: "Good Name", rarity: "rare", price: 100, detail: "Objectives count each win twice, and as one drawn and one as East", faan: none, helps: { winHands: (t) => t.wins, selfDraw: (t) => t.wins - t.selfDrawn, eastWin: (t) => t.wins - t.eastWins } },
      { id: "pearl", chinese: "龍珠", name: "Dragon’s Pearl", rarity: "legendary", price: 150, detail: "+1 faan on every win", faan: once(() => true) },
      { id: "moon", chinese: "撈月", name: "Moon from the Sea", rarity: "legendary", price: 150, detail: "+2 faan when you draw the winning tile yourself", faan: twice((h) => h.selfDrawn) },
      { id: "throne", chinese: "龍椅", name: "Dragon Throne", rarity: "legendary", price: 150, detail: "+2 faan while you are East", faan: twice((h) => h.east) },
      { id: "mountain", chinese: "玉山", name: "Jade Mountain", rarity: "legendary", price: 150, detail: "+1 faan for each pung or kong, whatever it is of", ...perTriplet(() => true) },
      { id: "grace", chinese: "通融", name: "Benefit of the Doubt", rarity: "legendary", price: 150, detail: "Clears one round that ends an objective short, and is used up", faan: none, misses: 1 },
    ] satisfies Upgrade[]
  ).map((u) => [u.id, u]),
) as Record<UpgradeId, Upgrade>;

export function isUpgradeId(value: unknown): value is UpgradeId {
  return (UPGRADE_IDS as readonly unknown[]).includes(value);
}

/** Faan the upgrades add to one triplet as it sits in the hand. */
export function tripletBonus(code: TileCode, owned: readonly UpgradeId[]): number {
  return owned.reduce((sum, id) => sum + (UPGRADES[id].triplet?.(code) ? (UPGRADES[id].each ?? 1) : 0), 0);
}

/** Those of these upgrades that help with an objective of this kind. */
export function helpersOf(kind: ObjectiveKind, owned: readonly UpgradeId[]): UpgradeId[] {
  return owned.filter((id) => UPGRADES[id].helps?.[kind]);
}

/** How many objectives the next round to fall short may be cleared without. */
export function mayMiss(owned: readonly UpgradeId[]): number {
  return owned.reduce((sum, id) => sum + (UPGRADES[id].misses ?? 0), 0);
}

/** How many upgrades the shop puts out at a time. */
export const SHOP_OFFERS = 3;

/** The most the first place in the shop costs, before any discount. */
export const FIRST_OFFER_MAX = 80;

/** What it costs with this much off, in whole chips. */
export function priceOf(id: UpgradeId, discount = 0): number {
  return Math.round((UPGRADES[id].price * (100 - discount)) / 100);
}

/** What the shop gives for one that is sold back: half of what it charges, or buying and selling would pay. */
export function salePrice(id: UpgradeId, discount = 0): number {
  return Math.floor(priceOf(id, discount) / 2);
}

/** What putting out other upgrades costs, for each time it has been done at this shop already. */
export const REROLL_CHIPS = 10;

/** The chance, in percent, of each rarity for a place in the shop, with this much luck. */
export function rarityOdds(luck: number): Record<Rarity, number> {
  const rare = 15 + 5 * luck;
  const legendary = 3 + 2 * luck;
  return { common: 100 - rare - legendary, rare, legendary };
}

/**
 * What the shop has after a round: drawn from the run's seed, and never
 * something already owned. The first is always a common one of the cheaper sort while
 * there are any, so that there is something the chips of a single round can buy.
 * `rerolls` is how often the player has paid to see others, and `shown` what
 * was out before, which does not come straight back while there is anything else.
 */
export function drawOffers(
  seed: number,
  round: number,
  owned: readonly UpgradeId[],
  { luck, offers: extra }: Pick<Perks, "luck" | "offers"> = NO_PERKS,
  rerolls = 0,
  shown: readonly UpgradeId[] = [],
): UpgradeId[] {
  const rng = createRng((seed ^ Math.imul(round, 0xc2b2ae35) ^ Math.imul(rerolls, 0x27d4eb2f)) >>> 0);
  const odds = rarityOdds(luck);
  const places = SHOP_OFFERS + extra;
  const free = UPGRADE_IDS.filter((id) => !owned.includes(id));
  const others = free.filter((id) => !shown.includes(id));
  const left = others.length >= places ? others : free;
  const offers: UpgradeId[] = [];
  while (offers.length < places && left.length > 0) {
    const roll = rng.next() * 100;
    const wanted: Rarity =
      offers.length === 0 || roll >= odds.rare + odds.legendary ? "common" : roll < odds.legendary ? "legendary" : "rare";
    const of = left.filter((id) => UPGRADES[id].rarity === wanted && (offers.length > 0 || UPGRADES[id].price <= FIRST_OFFER_MAX));
    // A rarity that has run out gives its place to whatever there is.
    const pool = of.length > 0 ? of : left;
    const id = pool[Math.floor(rng.next() * pool.length)];
    left.splice(left.indexOf(id), 1);
    offers.push(id);
  }
  return offers;
}
