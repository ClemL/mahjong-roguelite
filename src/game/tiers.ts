/**
 * How hard a run is, chosen before its first round. Each tier keeps what the
 * ones before it ask and adds one thing, and winning a run at one opens the next.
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
/** The least the opponents may win with at the last, and the round it starts from: all run long, it was a wall rather than a step. */
export const HARD_BOT_FAAN = 1;
export const HARD_BOTS_FROM = 7;

export const TIERS: readonly Tier[] = [
  { chinese: "茶樓", name: "Teahouse", detail: "The run as it is" },
  { chinese: "後巷", name: "Back Alley", detail: `Each round brings ${HARD_GEMS} gem, not ${GEMS_PER_ROUND}` },
  { chinese: "賭坊", name: "Gambling Den", detail: `The shops between rounds charge ${HARD_MARKUP}% more` },
  { chinese: "龍門", name: "Dragon Gate", detail: `From round ${HARD_BOTS_FROM}, opponents may win with ${HARD_BOT_FAAN} faan` },
];

export const LAST_TIER = TIERS.length - 1;

export function gemsPerRound(tier: number): number {
  return tier >= 1 ? HARD_GEMS : GEMS_PER_ROUND;
}

export function markupAt(tier: number): number {
  return tier >= 2 ? HARD_MARKUP : 0;
}

/** Everything that is different about a run at this tier, in the order it was added. */
export function tierTerms(tier: number): string[] {
  return TIERS.slice(1, tier + 1).map((t) => t.detail);
}
