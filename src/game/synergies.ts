/**
 * What owning related upgrades is worth on top of each of them: any two from a
 * set turn its synergy on, for as long as both are owned.
 *
 * Worked out from the upgrades every time and never kept, so buying the second
 * turns one on and selling it turns it off again. Like an upgrade, a synergy
 * only ever adds faan to a hand that is already complete.
 */
import { DRAGONS, suitOf } from "./tiles";
import type { UpgradeHand, UpgradeId } from "./upgrades";

export const SYNERGY_IDS = ["court", "kingdoms", "river", "quarry", "garden", "dawn", "tide", "market"] as const;
export type SynergyId = (typeof SYNERGY_IDS)[number];

/** How many of a set it takes. */
export const SYNERGY_NEEDS = 2;

export interface Synergy {
  chinese: string;
  name: string;
  /** What it does, in full. */
  detail: string;
  /** The upgrades it may be made of. */
  of: readonly UpgradeId[];
  faan: (hand: UpgradeHand) => number;
}

const once = (when: (hand: UpgradeHand) => boolean) => (hand: UpgradeHand) => (when(hand) ? 1 : 0);
const chows = (hand: UpgradeHand) => hand.sets.filter((s) => s.type === "chow").length;
const suits = (hand: UpgradeHand) => new Set(hand.sets.map((s) => suitOf(s.codes[0])).filter(Boolean)).size;

export const SYNERGIES: Record<SynergyId, Synergy> = {
  court: {
    chinese: "龍庭",
    name: "Dragon Court",
    detail: "+2 faan with a set or the pair of any Dragon",
    of: ["redDragon", "greenDragon", "whiteDragon", "dragons"],
    faan: (h) => ([h.pair, ...h.sets.map((s) => s.codes[0])].some((code) => code !== null && DRAGONS.includes(code)) ? 2 : 0),
  },
  kingdoms: {
    chinese: "結盟",
    name: "Alliance",
    detail: "+1 faan with sets of two suits or more",
    of: ["characters", "dots", "bamboo", "threeSuits"],
    faan: once((h) => suits(h) >= 2),
  },
  river: {
    chinese: "長江",
    name: "Three Gorges",
    detail: "+1 faan with three chows or more",
    of: ["allChows", "ladder", "twins"],
    faan: once((h) => chows(h) >= 3),
  },
  quarry: {
    chinese: "石場",
    name: "Quarry",
    detail: "+1 faan with two pungs or kongs or more",
    of: ["winds", "ends", "middles", "kong", "stones", "mountain"],
    faan: once((h) => h.sets.length - chows(h) >= 2),
  },
  garden: {
    chinese: "花園",
    name: "Full Garden",
    detail: "+1 faan with a flower or season",
    of: ["flowers", "bloom"],
    faan: once((h) => h.flowers >= 1),
  },
  dawn: {
    chinese: "日出",
    name: "Sunrise",
    detail: "+1 faan once the deal has passed on from you",
    of: ["east", "throne"],
    // They pay while the player is East, where the limit left nothing for this to add.
    faan: once((h) => !h.east),
  },
  tide: {
    chinese: "夜潮",
    name: "Night Tide",
    detail: "+1 faan when you draw the winning tile yourself",
    of: ["selfDraw", "concealed", "moon"],
    faan: once((h) => h.selfDrawn),
  },
  market: {
    chinese: "市集",
    name: "Market Day",
    detail: "+1 faan when you win on a discard with a claimed set",
    of: ["openHouse", "thanks", "chairs"],
    faan: once((h) => !h.selfDrawn && h.claimed > 0),
  },
};

const held = (id: SynergyId, owned: readonly UpgradeId[]) => SYNERGIES[id].of.filter((u) => owned.includes(u)).length;

/** The synergies these upgrades turn on, in the order they are listed. */
export function synergiesOf(owned: readonly UpgradeId[]): SynergyId[] {
  return SYNERGY_IDS.filter((id) => held(id, owned) >= SYNERGY_NEEDS);
}

/** The set an upgrade belongs to, if it is in one. None is in two. */
export function synergyWith(upgrade: UpgradeId): SynergyId | null {
  return SYNERGY_IDS.find((id) => SYNERGIES[id].of.includes(upgrade)) ?? null;
}

/** What buying this would do for its set: turn it on, or make a start. Null when it would do neither. */
export function synergyStep(upgrade: UpgradeId, owned: readonly UpgradeId[]): { id: SynergyId; completes: boolean } | null {
  const id = synergyWith(upgrade);
  if (!id || owned.includes(upgrade) || held(id, owned) >= SYNERGY_NEEDS) return null;
  return { id, completes: held(id, owned) === SYNERGY_NEEDS - 1 };
}
