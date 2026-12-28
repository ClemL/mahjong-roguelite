/**
 * The one rule each story's boss bends in the last round. The computer behind
 * the boss plays as it always does; what changes is the table around it.
 *
 * The rule is carried in `RuleConfig.boss`, so it is settled when the round is
 * dealt. Only the story's own last round has one: a boss met in a run carried
 * on past that is an opponent like any other.
 */
import type { RuleConfig } from "./rules";
import type { StoryId } from "./story";
import type { Seat } from "./tiles";

export type BossRuleId = "iron" | "encore" | "crown" | "eclipse";

export interface BossRule {
  chinese: string;
  name: string;
  /** What it does, said without saying who the boss is. */
  detail: string;
}

/** Gems it takes to turn away a win of a boss behind Cold Iron. */
export const IRON_GEMS = 2;
/** Tiles a new moon takes off the mini wall. */
export const ECLIPSE_TILES = 12;
/** What a win of the boss's pays, to what it would be, under Encore. */
export const ENCORE_TIMES = 1.5;

export const BOSS_RULES: Record<BossRuleId, BossRule> = {
  iron: { chinese: "寒鐵", name: "Cold Iron", detail: `Turning the boss’s win away takes ${IRON_GEMS} gems` },
  encore: { chinese: "返場", name: "Encore", detail: "Every win of the boss’s pays half as much again" },
  crown: { chinese: "王座", name: "Seated for Good", detail: "The boss is never knocked out when the wall runs out" },
  eclipse: { chinese: "月蝕", name: "New Moon", detail: `The wall is ${ECLIPSE_TILES} tiles shorter` },
};

const RULE_OF: Record<StoryId, BossRuleId> = { smith: "iron", stage: "encore", throne: "crown", moon: "eclipse" };

export const bossRuleOf = (story: StoryId): BossRuleId => RULE_OF[story];

/** Whether this seat is a boss with this rule. */
export function bossHas(config: Pick<RuleConfig, "boss">, seat: Seat, rule: BossRuleId): boolean {
  return config.boss?.seat === seat && config.boss.rule === rule;
}

/** What each payer owes this seat for a hand worth `value`. */
export function bossValue(config: Pick<RuleConfig, "boss">, seat: Seat, value: number): number {
  return bossHas(config, seat, "encore") ? Math.ceil(value * ENCORE_TIMES) : value;
}

/** Gems it takes to turn a win of this seat's away. */
export function gemsToDismiss(config: Pick<RuleConfig, "boss">, seat: Seat): number {
  return bossHas(config, seat, "iron") ? IRON_GEMS : 1;
}
