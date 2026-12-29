/**
 * What an upgrade in the shop would do for a hand the player has already won,
 * scored by the same `scoreHand` as the win was, so the shop cannot promise
 * what the table would not count.
 */
import { type RuleConfig, minFaanFor } from "./rules";
import { type PatternHit, type WinContext, scoreHand } from "./scoring";
import type { UpgradeId } from "./upgrades";

/** One of the player's wins as it was laid down, without the rules and the upgrades it was scored with. */
export interface WonHand extends Omit<WinContext, "config" | "upgrades"> {
  round: number;
  handNumber: number;
}

/** How many wins a run keeps, the newest: they go to the screen whenever the shop is open. */
export const WON_HANDS_KEPT = 12;

/** The rules a trial goes by: the next round's limit, since that is the first an upgrade can pay in. */
export interface TryOnRules {
  config: RuleConfig;
  limitFaan: number;
}

export interface Worth {
  /** All it comes to, and what it is paid as. */
  faan: number;
  paid: number;
  /** It would be too little to win with. */
  short: boolean;
}

export interface TryOn {
  before: Worth;
  after: Worth;
  /** What it scores that it would not without the upgrade, or scores more for. */
  gains: PatternHit[];
}

function scored(won: WonHand, upgrades: readonly UpgradeId[], { config, limitFaan }: TryOnRules): { worth: Worth; patterns: PatternHit[] } {
  const score = scoreHand({ ...won, upgrades, config: { ...config, limitFaan } });
  // It was a complete hand when it was won, and still is.
  if (!score) throw new Error("A hand that was won does not score");
  return { worth: { faan: score.faan, paid: score.scoredFaan, short: score.faan < minFaanFor(config, true) }, patterns: score.patterns };
}

/** What the hand would be worth with these upgrades. */
export function worthWith(won: WonHand, upgrades: readonly UpgradeId[], rules: TryOnRules): Worth {
  return scored(won, upgrades, rules).worth;
}

/** The hand without this upgrade and with it, next to everything else that is owned. */
export function tryOn(won: WonHand, id: UpgradeId, owned: readonly UpgradeId[], rules: TryOnRules): TryOn {
  const others = owned.filter((u) => u !== id);
  const before = scored(won, others, rules);
  const after = scored(won, [...others, id], rules);
  const had = new Map(before.patterns.map((p) => [p.key, p.faan]));
  const gains = after.patterns.filter((p) => p.faan > (had.get(p.key) ?? 0)).map((p) => ({ ...p, faan: p.faan - (had.get(p.key) ?? 0) }));
  return { before: before.worth, after: after.worth, gains };
}
