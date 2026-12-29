/**
 * How hard a run is, chosen before its first round. Each tier keeps what the
 * ones before it ask and adds to it, and winning a run at one opens the next.
 *
 * Fewer gems and dearer upgrades alone make little difference: gems pile up
 * unspent, and late in a run there are chips to spare. What a round asks for
 * does, so the second and third tiers each ask more as well.
 *
 * Which are open is worked out from the runs on record, as achievements are,
 * and never stored.
 */
import { GEMS_PER_ROUND } from "./rules";

export interface Tier {
  chinese: string;
  name: string;
  /** What it adds to the tier before it. */
  detail: string;
}

/** Gems a round gives from the second tier on. */
export const HARD_GEMS = GEMS_PER_ROUND - 1;
/** Percent the shops between rounds put on every price from the third. */
export const HARD_MARKUP = 25;
/** Objectives a run opens with from the second, over what it would. */
export const HARD_OPENING = 1;
/** Objectives raised from the third, over what would be: in odd rounds, since in every round the late ones were next to hopeless. */
export const HARD_RAISES = 1;
/** The least the opponents may win with at the last, and the round it starts from: all run long, it was a wall rather than a step. */
export const HARD_BOT_FAAN = 1;
export const HARD_BOTS_FROM = 7;

export const TIERS: readonly Tier[] = [
  { chinese: "茶樓", name: "Teahouse", detail: "The run as it is" },
  { chinese: "後巷", name: "Back Alley", detail: `The run opens with ${HARD_OPENING === 1 ? "one more objective" : `${HARD_OPENING} more objectives`}, and each round brings ${HARD_GEMS} gem, not ${GEMS_PER_ROUND}` },
  { chinese: "賭坊", name: "Gambling Den", detail: `From round 3, every other round raises ${HARD_RAISES === 1 ? "one more objective" : `${HARD_RAISES} more objectives`}, and the shops between rounds charge ${HARD_MARKUP}% more` },
  { chinese: "龍門", name: "Dragon Gate", detail: `From round ${HARD_BOTS_FROM}, opponents may win with ${HARD_BOT_FAAN} faan` },
];

export const LAST_TIER = TIERS.length - 1;

export function gemsPerRound(tier: number): number {
  return tier >= 1 ? HARD_GEMS : GEMS_PER_ROUND;
}

/** How many more objectives than usual a run at this tier opens with. */
export function extraOpening(tier: number): number {
  return tier >= 1 ? HARD_OPENING : 0;
}

/** How many more than usual this round raises. */
export function extraRaises(tier: number, round: number): number {
  return tier >= 2 && round % 2 === 1 ? HARD_RAISES : 0;
}

export function markupAt(tier: number): number {
  return tier >= 2 ? HARD_MARKUP : 0;
}

/** Everything that is different about a run at this tier, in the order it was added. */
export function tierTerms(tier: number): string[] {
  return TIERS.slice(1, tier + 1).map((t) => t.detail);
}
