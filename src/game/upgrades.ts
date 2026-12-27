/**
 * What the shop between rounds sells: small upgrades for the run, each adding
 * faan to a win that meets its condition.
 *
 * They only ever add to a hand that is already complete, and they are the
 * player's alone. The extra faan is faan like any other: it counts towards the
 * minimum, the limit, the payout and the objectives.
 */
import { createRng } from "./rng";
import { DRAGONS, type Suit, type TileCode, WINDS, isTerminal, suitOf } from "./tiles";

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
] as const;

export type UpgradeId = (typeof UPGRADE_IDS)[number];

/** A winning hand, as far as an upgrade asks about it. */
export interface UpgradeHand {
  /** Every set it went out with. Empty for a hand not made of sets, such as seven pairs. */
  sets: { type: "chow" | "pung" | "kong"; codes: TileCode[] }[];
  /** Nothing in it was claimed. */
  concealed: boolean;
  selfDrawn: boolean;
  flowers: number;
  east: boolean;
}

export interface Upgrade {
  id: UpgradeId;
  chinese: string;
  name: string;
  /** What it does, in full. */
  detail: string;
  /** In chips. */
  price: number;
  /** Faan it adds to this hand. */
  faan: (hand: UpgradeHand) => number;
  /** Whether a triplet of this tile earns it, for the ones paid by the triplet: what the set hints read. */
  triplet?: (code: TileCode) => boolean;
}

/** One faan for each triplet, or kong, of a tile that counts. */
function perTriplet(triplet: (code: TileCode) => boolean): Pick<Upgrade, "faan" | "triplet"> {
  return { triplet, faan: (hand) => hand.sets.filter((s) => s.type !== "chow" && triplet(s.codes[0])).length };
}

const once = (when: (hand: UpgradeHand) => boolean) => (hand: UpgradeHand) => (when(hand) ? 1 : 0);
const setOf = (suit: Suit) => once((hand) => hand.sets.some((s) => suitOf(s.codes[0]) === suit));

/** Flowers and seasons, together, that Flower Basket asks for. */
export const BASKET_FLOWERS = 2;

/** Priced on how often a win meets the condition: a set of one suit is in most hands, a kong in few. */
export const UPGRADES: Record<UpgradeId, Upgrade> = Object.fromEntries(
  (
    [
      { id: "redDragon", chinese: "紅中", name: "Red Lantern", price: 40, detail: "+1 faan for a set of Red Dragons", ...perTriplet((c) => c === DRAGONS[0]) },
      { id: "greenDragon", chinese: "發財", name: "Jade Seal", price: 40, detail: "+1 faan for a set of Green Dragons", ...perTriplet((c) => c === DRAGONS[1]) },
      { id: "whiteDragon", chinese: "白板", name: "Blank Page", price: 40, detail: "+1 faan for a set of White Dragons", ...perTriplet((c) => c === DRAGONS[2]) },
      { id: "winds", chinese: "風牌", name: "Weather Vane", price: 50, detail: "+1 faan for each set of Winds, whichever wind it is", ...perTriplet((c) => WINDS.includes(c)) },
      { id: "ends", chinese: "幺九", name: "Bookends", price: 50, detail: "+1 faan for each pung or kong of 1s or 9s", ...perTriplet(isTerminal) },
      { id: "characters", chinese: "萬子", name: "Ink Brush", price: 80, detail: "+1 faan with a chow, pung or kong of Characters", faan: setOf("m") },
      { id: "dots", chinese: "筒子", name: "Loose Change", price: 80, detail: "+1 faan with a chow, pung or kong of Dots", faan: setOf("p") },
      { id: "bamboo", chinese: "索子", name: "Bamboo Grove", price: 80, detail: "+1 faan with a chow, pung or kong of Bamboo", faan: setOf("s") },
      { id: "allChows", chinese: "平糊", name: "Long River", price: 50, detail: "+1 faan when all four sets are chows", faan: once((h) => h.sets.length === 4 && h.sets.every((s) => s.type === "chow")) },
      { id: "kong", chinese: "槓", name: "Fourth Wheel", price: 40, detail: "+1 faan for each kong", faan: (h) => h.sets.filter((s) => s.type === "kong").length },
      { id: "selfDraw", chinese: "自摸", name: "Lucky Fingers", price: 60, detail: "+1 faan when you draw the winning tile yourself", faan: once((h) => h.selfDrawn) },
      { id: "concealed", chinese: "門前清", name: "Closed Fan", price: 60, detail: "+1 faan when you have claimed no set", faan: once((h) => h.concealed) },
      { id: "flowers", chinese: "花", name: "Flower Basket", price: 60, detail: `+1 faan with ${BASKET_FLOWERS} or more flowers or seasons`, faan: once((h) => h.flowers >= BASKET_FLOWERS) },
      { id: "east", chinese: "莊家", name: "Morning Sun", price: 50, detail: "+1 faan while you are East", faan: once((h) => h.east) },
    ] satisfies Upgrade[]
  ).map((u) => [u.id, u]),
) as Record<UpgradeId, Upgrade>;

export function isUpgradeId(value: unknown): value is UpgradeId {
  return (UPGRADE_IDS as readonly unknown[]).includes(value);
}

/** Faan the upgrades add to one triplet as it sits in the hand. */
export function tripletBonus(code: TileCode, owned: readonly UpgradeId[]): number {
  return owned.filter((id) => UPGRADES[id].triplet?.(code)).length;
}

/** How many upgrades the shop puts out at a time. */
export const SHOP_OFFERS = 3;

/** What the shop has after a round: drawn from the run's seed, and never something already owned. */
export function drawOffers(seed: number, round: number, owned: readonly UpgradeId[]): UpgradeId[] {
  const rng = createRng((seed ^ Math.imul(round, 0xc2b2ae35)) >>> 0);
  const pool = UPGRADE_IDS.filter((id) => !owned.includes(id));
  const offers: UpgradeId[] = [];
  while (offers.length < SHOP_OFFERS && pool.length > 0) {
    offers.push(...pool.splice(Math.floor(rng.next() * pool.length), 1));
  }
  return offers;
}
