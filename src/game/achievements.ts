/**
 * Achievements: each can be earned once a run, and the first time ever it
 * unlocks something for every run after (`perks.ts`).
 *
 * What a player has ever earned is not kept on its own. Each run's saved
 * summary says what it earned, and `Past` is added up from those.
 */
import type { GameState } from "./engine";
import type { GameStats } from "./gameStats";
import { winsOf } from "./objectives";
import type { Sign } from "./opponents";
import { type Perks, sumPerks } from "./perks";
import type { Seat } from "./tiles";
import { UPGRADES, type UpgradeId } from "./upgrades";

export type AchievementId =
  | "offTheMark"
  | "selfMade"
  | "bigFish"
  | "hatTrick"
  | "pungFu"
  | "chowHound"
  | "kongGong"
  | "flowerGarden"
  | "topOfTheTable"
  | "whale"
  | "halfway"
  | "storysEnd"
  | "goodCustomer"
  | "rareFind"
  | "regular"
  | "oldHand";

export interface Achievement {
  id: AchievementId;
  /** Drawn beside the title; the title always says it in words. */
  icon: string;
  title: string;
  /** How it is earned, said the way the toast and the final scores show it. */
  detail: string;
  /** What it unlocks for good. */
  unlocks: Partial<Perks>;
  /** For one counted over every run: how many it takes, and of what. */
  goal?: { of: number; count: "roundsCleared" | "handsWon" };
}

/** What a player has come across, which is what the codex will tell them of. */
export interface Found {
  /** Everybody who has sat down at a table with them. */
  met: Sign[];
  /** Every upgrade they have bought. */
  bought: UpgradeId[];
}

/** What a player brings to a run from all the runs before it. */
export interface Past {
  /** Everything they have ever earned, in the order it is listed. */
  earned: AchievementId[];
  roundsCleared: number;
  handsWon: number;
  /** Missing from a run begun before it was kept. */
  found?: Found;
  /** The hardest tier open to them. Missing from a run begun before there were any. */
  tier?: number;
}

export const NO_PAST: Past = { earned: [], roundsCleared: 0, handsWon: 0 };

/** One achievement, earned once a run. */
export interface Earned {
  id: AchievementId;
  seat: Seat;
  /** The person's name when they earned it. */
  name: string;
  round: number;
  hand: number;
  /** The first time in any run, so it has just unlocked something. */
  first?: boolean;
}

/** The run an achievement is earned in, as far as one asks about it. */
export interface RunSoFar {
  round: number;
  won: boolean;
  rounds: readonly { round: number; cleared: boolean; wins: number }[];
  upgrades: readonly UpgradeId[];
  /** Null when the record could not be read, undefined for a player who keeps none. */
  past?: Past | null;
}

/** Thresholds, in one place so the words and the tests read them from here. */
export const BIG_FISH_FAAN = 5;
export const HAT_TRICK_WINS = 3;
export const PUNG_FU_PUNGS = 3;
export const CHOW_HOUND_CHOWS = 4;
export const FLOWER_GARDEN_FLOWERS = 4;
export const WHALE_FAAN = 8;
export const HALFWAY_ROUNDS = 4;
export const GOOD_CUSTOMER_UPGRADES = 4;
export const REGULAR_ROUNDS = 10;
export const OLD_HAND_WINS = 50;

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "offTheMark", icon: "🎯", title: "Off the Mark", detail: "Win a hand", unlocks: { chips: 10 } },
  { id: "selfMade", icon: "✋", title: "Self-Made 自摸", detail: "Win on a tile you drew yourself", unlocks: { chips: 10 } },
  { id: "bigFish", icon: "🐟", title: "Big Fish", detail: `Win a hand worth ${BIG_FISH_FAAN} faan or more`, unlocks: { luck: 1 } },
  { id: "hatTrick", icon: "🎩", title: "Hat Trick", detail: `Win ${HAT_TRICK_WINS} hands in one round`, unlocks: { luck: 1 } },
  { id: "pungFu", icon: "🥋", title: "Pung Fu", detail: `Claim ${PUNG_FU_PUNGS} pungs in one round`, unlocks: { chips: 10 } },
  { id: "chowHound", icon: "🍜", title: "Chow Hound", detail: `Claim ${CHOW_HOUND_CHOWS} chows in one round`, unlocks: { chips: 10 } },
  { id: "kongGong", icon: "🔔", title: "Kong Gong", detail: "Make a kong", unlocks: { chips: 10 } },
  {
    id: "flowerGarden",
    icon: "🌸",
    title: "Flower Garden",
    detail: `Hold ${FLOWER_GARDEN_FLOWERS} flowers or seasons at once`,
    unlocks: { chips: 10 },
  },
  { id: "topOfTheTable", icon: "🏆", title: "Top of the Table", detail: "Finish a round with the most chips", unlocks: { chips: 20 } },
  { id: "whale", icon: "🐋", title: "Whale", detail: `Win a hand worth ${WHALE_FAAN} faan or more`, unlocks: { luck: 1 } },
  { id: "halfway", icon: "⛰️", title: "Halfway House", detail: `Clear ${HALFWAY_ROUNDS} rounds in one run`, unlocks: { offers: 1 } },
  { id: "storysEnd", icon: "📜", title: "Story’s End", detail: "Win a run", unlocks: { chips: 50 } },
  {
    id: "goodCustomer",
    icon: "🧧",
    title: "Good Customer",
    detail: `Own ${GOOD_CUSTOMER_UPGRADES} upgrades in one run`,
    unlocks: { discount: 10 },
  },
  { id: "rareFind", icon: "💎", title: "Rare Find", detail: "Buy a rare or legendary upgrade", unlocks: { luck: 1 } },
  {
    id: "regular",
    icon: "🍵",
    title: "Regular",
    detail: `Clear ${REGULAR_ROUNDS} rounds, over all your runs`,
    unlocks: { chips: 20 },
    goal: { of: REGULAR_ROUNDS, count: "roundsCleared" },
  },
  {
    id: "oldHand",
    icon: "🀄",
    title: "Old Hand",
    detail: `Win ${OLD_HAND_WINS} hands, over all your runs`,
    unlocks: { chips: 20 },
    goal: { of: OLD_HAND_WINS, count: "handsWon" },
  },
];

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function achievement(id: AchievementId): Achievement {
  return BY_ID.get(id)!;
}

/** What everything a player has earned gives a run. */
export function perksOf(earned: readonly AchievementId[]): Perks {
  return sumPerks(earned.map((id) => achievement(id).unlocks));
}

const roundsCleared = (run: RunSoFar) => run.rounds.filter((r) => r.cleared).length;

/** A goal counted over every run is never known to be met without the runs before. */
const reached = (run: RunSoFar | undefined, id: AchievementId, here: (run: RunSoFar) => number) => {
  const { of, count } = achievement(id).goal!;
  return !!run?.past && run.past[count] + here(run) >= of;
};

/** What each achievement looks at: the round so far, the room's counts of it, and the run. */
const EARNS: Record<AchievementId, (seat: Seat, state: GameState, stats: GameStats, run?: RunSoFar) => boolean> = {
  offTheMark: (seat, state) => state.history.some((h) => winsOf(h, seat).length > 0),
  selfMade: (seat, state) => state.history.some((h) => winsOf(h, seat).some((w) => w.selfDrawn)),
  bigFish: (seat, state) => state.history.some((h) => winsOf(h, seat).some((w) => w.faan >= BIG_FISH_FAAN)),
  hatTrick: (seat, state) => state.history.reduce((n, h) => n + winsOf(h, seat).length, 0) >= HAT_TRICK_WINS,
  pungFu: (seat, _state, stats) => stats.pungs[seat] >= PUNG_FU_PUNGS,
  chowHound: (seat, _state, stats) => stats.chows[seat] >= CHOW_HOUND_CHOWS,
  kongGong: (seat, _state, stats) => stats.kongs[seat] >= 1,
  flowerGarden: (seat, state) => state.players[seat].flowers.length >= FLOWER_GARDEN_FLOWERS,
  topOfTheTable: (seat, state) =>
    state.phase === "gameOver" &&
    state.history.length > 0 &&
    state.scores[seat] === Math.max(...state.scores),
  whale: (seat, state) => state.history.some((h) => winsOf(h, seat).some((w) => w.faan >= WHALE_FAAN)),
  halfway: (_seat, _state, _stats, run) => !!run && roundsCleared(run) >= HALFWAY_ROUNDS,
  storysEnd: (_seat, _state, _stats, run) => !!run?.won,
  goodCustomer: (_seat, _state, _stats, run) => !!run && run.upgrades.length >= GOOD_CUSTOMER_UPGRADES,
  rareFind: (_seat, _state, _stats, run) => !!run?.upgrades.some((id) => UPGRADES[id].rarity !== "common"),
  regular: (_seat, _state, _stats, run) => reached(run, "regular", roundsCleared),
  oldHand: (seat, state, _stats, run) =>
    reached(run, "oldHand", ({ round, rounds }) => {
      // A settled round is in the record already, and still in the state.
      const now = rounds.some((r) => r.round === round) ? 0 : state.history.flatMap((h) => winsOf(h, seat)).length;
      return rounds.reduce((n, r) => n + r.wins, now);
    }),
};

/**
 * The achievements earned since `earned` was last brought up to date, in the
 * order they are listed. Earned once a run, except one counted over every run,
 * which once met would be met again by the first hand of each.
 */
export function newlyEarned(
  state: GameState,
  stats: GameStats,
  earned: readonly Earned[],
  who: { seat: Seat; name: string; round: number },
  run?: RunSoFar,
): Earned[] {
  const past = run?.past;
  return ACHIEVEMENTS.filter(
    ({ id, goal }) =>
      !earned.some((e) => e.id === id) && !(goal && past?.earned.includes(id)) && EARNS[id](who.seat, state, stats, run),
  ).map(({ id }) => ({
    id,
    ...who,
    hand: state.handNumber,
    ...(past && !past.earned.includes(id) ? { first: true } : {}),
  }));
}
