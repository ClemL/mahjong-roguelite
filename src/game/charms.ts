/**
 * The perk a run is started with: three are put out before round 1, and the
 * player keeps one of them for the whole run.
 *
 * They are called charms in the code because `perks.ts` is already what an
 * achievement unlocks. Unlike those, and unlike the shop's upgrades, a charm
 * bends a rule at the table: what each does is in `engine.ts` and `run.ts`,
 * wherever the rule it bends is.
 */
import { createRng } from "./rng";

export const CHARM_IDS = ["trade", "thief", "jewel", "redraw", "reach", "bouquet", "envelope", "haggler", "eye", "cutter", "spoils", "umbrella", "whisker"] as const;

export type CharmId = (typeof CHARM_IDS)[number];

/** How many of them a run puts out to choose from. */
export const CHARM_OFFERS = 3;

/** Gems the Jewel Box adds to what every round gives. */
export const JEWEL_GEMS = 1;

/** Chips the Red Envelope adds to the purse with every round cleared. */
export const ENVELOPE_CHIPS = 30;

/** Percent the Haggler takes off everything in the shop, on top of what achievements do. */
export const HAGGLER_OFF = 25;

/** Steps up the shop's odds that the Keen Eye is worth, beside its one more upgrade to choose from. */
export const EYE_LUCK = 2;

/** Chips the Gem Cutter pays for each gem in hand when a round is cleared. */
export const CUTTER_CHIPS = 10;

export interface Charm {
  chinese: string;
  name: string;
  /** What it does, in full. */
  detail: string;
}

export const CHARMS: Record<CharmId, Charm> = {
  trade: {
    chinese: "交換",
    name: "Trading Post",
    detail: "Once a hand, when you chow, you may swap that chow for a set another player has on show",
  },
  thief: {
    chinese: "偷花",
    name: "Flower Thief",
    detail: "Discard the same tile twice in a row and you take a flower or season of your own wind from whoever has one",
  },
  jewel: { chinese: "寶盒", name: "Jewel Box", detail: `+${JEWEL_GEMS} gem at the start of every round` },
  redraw: {
    chinese: "重摸",
    name: "Second Draw",
    detail: "Once a hand, on your turn, you may send the tile you just drew back to the wall for another at random",
  },
  reach: { chinese: "長手", name: "Long Reach", detail: "You may chow from any player, not only the one before you" },
  bouquet: {
    chinese: "迎春",
    name: "Host’s Bouquet",
    detail: "Every hand you deal starts with a flower or season of your own wind, if the wall has one",
  },
  envelope: { chinese: "利是", name: "Red Envelope", detail: `+${ENVELOPE_CHIPS} chips in your purse for every round you clear` },
  haggler: { chinese: "講價", name: "Haggler", detail: `${HAGGLER_OFF}% off everything in the shop between rounds` },
  eye: { chinese: "慧眼", name: "Keen Eye", detail: "The shop between rounds puts out one more upgrade, with better odds of rare ones" },
  cutter: { chinese: "玉匠", name: "Gem Cutter", detail: `When you clear a round, every gem you still hold pays ${CUTTER_CHIPS} chips, and you keep the gem` },
  spoils: { chinese: "戰利", name: "Spoils", detail: "+1 gem for every opponent knocked out, once the hand is over" },
  umbrella: { chinese: "紙傘", name: "Paper Umbrella", detail: "You pay half when an opponent wins on their own draw" },
  whisker: { chinese: "龍鬚", name: "Dragon’s Whisker", detail: "Every hand you deal starts with a pair of dragons, if the wall has one" },
};

export function isCharmId(value: unknown): value is CharmId {
  return (CHARM_IDS as readonly unknown[]).includes(value);
}

/** The three this run may choose between, always the same for the same seed. */
export function drawCharms(seed: number): CharmId[] {
  const rng = createRng((seed ^ 0x3c6ef372) >>> 0);
  const left = [...CHARM_IDS];
  return Array.from({ length: CHARM_OFFERS }, () => left.splice(Math.floor(rng.next() * left.length), 1)[0]);
}
