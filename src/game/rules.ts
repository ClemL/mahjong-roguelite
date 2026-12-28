/**
 * House rules. Hong Kong scoring varies by table; these are the defaults this
 * app plays with, and every number here is shown to the player in the Rules
 * panel so nothing is hidden behind the scoreboard.
 */

import type { BossRuleId } from "./bosses";
import type { Seat } from "./tiles";

export interface FaanTable {
  allChows: number;
  allPungs: number;
  halfFlush: number;
  fullFlush: number;
  terminalsAndHonors: number;
  allTerminals: number;
  allHonors: number;
  smallThreeDragons: number;
  bigThreeDragons: number;
  smallFourWinds: number;
  bigFourWinds: number;
  fourKongs: number;
  thirteenOrphans: number;
  nineGates: number;
  sevenPairs: number;
  honorTriplet: number;
  selfDraw: number;
  concealedHand: number;
  allExposed: number;
  kongReplacement: number;
  robbingKong: number;
  lastTile: number;
  bonusSet: number;
  allEightBonus: number;
  noBonus: number;
  heavenlyHand: number;
  earthlyHand: number;
}

/** Faan minimums a table can be set to. 3 is the Hong Kong standard. */
export const MIN_FAAN_CHOICES = [0, 1, 3, 5] as const;
export type MinFaan = (typeof MIN_FAAN_CHOICES)[number];

/** Wind rounds a game can run: East only, East and South, or all four. */
export const ROUND_CHOICES = [1, 2, 4] as const;

export interface RuleConfig {
  /**
   * Minimum faan required to declare a win. The Hong Kong standard is 3;
   * 0 allows a chicken hand (雞糊) to win for a single point.
   */
  minFaan: number;
  /**
   * The least the computer may win with, where that is more than `minFaan`.
   * Missing from a table saved before it was asked for more than the player is.
   */
  botMinFaan?: number;
  /** Faan cap — 滿糊. */
  limitFaan: number;
  /** payoutTable[faan] = points a single payer owes. */
  payoutTable: number[];
  /**
   * A win off a discard is paid in full by the discarder; with this on, the
   * two players who did not throw it also pay half of it each (rounded up).
   * Off, the discarder alone pays (出銃全包).
   */
  othersPayHalf: boolean;
  /**
   * When two or three players can win on the same discard, every one who
   * declares is paid (雙響, 三響). Off, only the first after the discarder
   * wins (截糊).
   */
  multipleWinners: boolean;
  /** When true a washed-out hand keeps the dealership in place (流局連莊). */
  dealerKeepsOnWashout: boolean;
  /**
   * When false the eight bonus tiles are left out of the set — 136 tiles —
   * and nothing is scored for them, No Bonus Tiles included.
   */
  flowers: boolean;
  /**
   * Wind rounds in a game, four dealerships each: 1 is the East round alone,
   * 2 adds the South round, 4 plays every wind.
   */
  rounds: number;
  /**
   * 包: whoever feeds a player the set that makes a third dragon set or a
   * fourth set of any kind pays the whole of that player's self-drawn win.
   */
  liability: boolean;
  /**
   * Every tile in the wall is drawn before a hand washes out. Off, the last
   * `DEAD_WALL_TILES` stay where they are as a dead wall (尾牌): kong and
   * flower replacements still come from the back, and the hand is over once
   * only the dead wall is left.
   */
  playOutWall: boolean;
  /**
   * How many tiles are left to draw once everyone has been dealt in; the rest
   * are set aside unseen for the hand. Missing, the whole wall is played.
   */
  miniWall?: number;
  /** Who at this table is the boss, and the rule that bends for them. Missing in every round but a story's last. */
  boss?: { seat: Seat; rule: BossRuleId };
  /**
   * 現打 / sacred discard: a player may not win off a discard (or a robbed
   * kong) of a tile they have thrown themselves this hand. Self-draw is still
   * open to them. Hong Kong does not play it; some houses do.
   */
  sacredDiscard: boolean;
  /**
   * 七對子: seven distinct pairs, fully concealed, count as a winning hand.
   * Not part of the Hong Kong old-style set, so off by default.
   */
  sevenPairs: boolean;
  faan: FaanTable;
}

/** The tiles a table that does not play out the wall leaves standing: eight stacks. */
export const DEAD_WALL_TILES = 16;

export const DEFAULT_FAAN: FaanTable = {
  allChows: 1,
  allPungs: 3,
  halfFlush: 3,
  fullFlush: 7,
  terminalsAndHonors: 6,
  allTerminals: 10,
  allHonors: 10,
  smallThreeDragons: 5,
  bigThreeDragons: 8,
  smallFourWinds: 10,
  bigFourWinds: 13,
  fourKongs: 13,
  thirteenOrphans: 13,
  nineGates: 10,
  sevenPairs: 4,
  honorTriplet: 1,
  selfDraw: 1,
  concealedHand: 1,
  allExposed: 3,
  kongReplacement: 1,
  robbingKong: 1,
  lastTile: 1,
  bonusSet: 3,
  allEightBonus: 13,
  noBonus: 1,
  heavenlyHand: 13,
  earthlyHand: 13,
};

/**
 * Chips each player sits down with at a table with a tablet. A chip is a
 * point: the balance is this plus the running score.
 */
export const STARTING_CHIPS = 100;

/** Classic Hong Kong doubling table, to a 10 faan limit. */
export const DEFAULT_PAYOUT_TABLE = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128];

export const DEFAULT_RULES: RuleConfig = {
  // One faan, not the Hong Kong standard of three: a table of mixed hands
  // finishes far more of them, and the minimum is one tap away in settings.
  minFaan: 1,
  botMinFaan: 2,
  limitFaan: 10,
  payoutTable: DEFAULT_PAYOUT_TABLE,
  othersPayHalf: true,
  multipleWinners: false,
  dealerKeepsOnWashout: false,
  flowers: true,
  rounds: 4,
  liability: true,
  playOutWall: true,
  sacredDiscard: false,
  sevenPairs: false,
  faan: DEFAULT_FAAN,
};

/** The wall a run is played with: short enough that it runs out, and somebody is knocked out, about once a round. */
export const MINI_WALL = 56;

/** Gems the player is given as each round starts. One turns a computer's win away. */
export const GEMS_PER_ROUND = 2;

/** The most faan a hand is paid for: the first rounds pay little, and the last a good deal more. */
const LIMIT_STEPS = [[7, 7], [4, 5], [1, 3]] as const;

export function limitFaanFor(round: number): number {
  return LIMIT_STEPS.find(([from]) => round >= from)?.[1] ?? 3;
}

/** The least a seat may win with: the table's minimum, and more than that for the computer. */
export function minFaanFor(config: Pick<RuleConfig, "minFaan" | "botMinFaan">, isHuman: boolean): number {
  return isHuman ? config.minFaan : Math.max(config.minFaan, config.botMinFaan ?? 0);
}

/** Wind rounds this game runs. A table saved before the option existed ran one. */
export function roundsInGame(config: Pick<RuleConfig, "rounds">): number {
  return (ROUND_CHOICES as readonly number[]).includes(config.rounds) ? config.rounds : 1;
}

/** The game's length in words, e.g. "the East and South rounds". */
export function describeRounds(rounds: number): string {
  if (rounds >= 4) return "all four wind rounds";
  if (rounds === 2) return "the East and South rounds";
  return "the East round";
}

/** Whether this table plays with the bonus tiles. A table saved before the option existed did. */
export function flowersInPlay(config: Pick<RuleConfig, "flowers">): boolean {
  return config.flowers !== false;
}

/** Whether this table plays 包. A table saved before the option existed gets the default. */
export function liabilityInPlay(config: Pick<RuleConfig, "liability">): boolean {
  return config.liability !== false;
}

/** Whether every tile is drawn before a washout. A table saved before the option existed played them all. */
export function playOutWallInPlay(config: Pick<RuleConfig, "playOutWall">): boolean {
  return config.playOutWall !== false;
}

/** How many tiles stay in the wall when the hand washes out: none, or the dead wall. */
export function deadWallOf(config: Pick<RuleConfig, "playOutWall">): number {
  return playOutWallInPlay(config) ? 0 : DEAD_WALL_TILES;
}

/**
 * Whether the players who did not throw a winning discard pay half of it each.
 * A table saved before the option existed gets the default.
 */
export function othersPayHalfInPlay(config: Pick<RuleConfig, "othersPayHalf">): boolean {
  return config.othersPayHalf !== false;
}

/**
 * Whether every player who can win on a discard is paid, not just the first
 * after the discarder. A table saved before the option existed did the latter.
 */
export function multipleWinnersInPlay(config: Pick<RuleConfig, "multipleWinners">): boolean {
  return config.multipleWinners === true;
}

/** Whether a player is barred from winning on a tile they discarded. A table saved before the option existed was not. */
export function sacredDiscardInPlay(config: Pick<RuleConfig, "sacredDiscard">): boolean {
  return config.sacredDiscard === true;
}

/** Whether seven pairs is a winning hand. A table saved before the option existed did not score it. */
export function sevenPairsInPlay(config: Pick<RuleConfig, "sevenPairs">): boolean {
  return config.sevenPairs === true;
}

/** What each of the others pays on a discard win worth `value`: half, rounded up to a whole point. */
export function halfShare(value: number): number {
  return Math.ceil(value / 2);
}

/** A faan value, falling back to the default for a table saved before the pattern existed. */
export function faanFor(config: RuleConfig, key: keyof FaanTable): number {
  return config.faan[key] ?? DEFAULT_FAAN[key];
}

export interface RuleNote {
  title: string;
  body: string;
}

function describeMinimum(config: RuleConfig): string {
  const { minFaan } = config;
  const theirs = minFaanFor(config, false);
  return (
    (minFaan <= 0
      ? "There is no faan minimum, so even a chicken hand (雞糊, 0 faan) may be declared for one point."
      : `A win must be worth at least ${minFaan} faan, bonus tiles included.`) +
    (theirs > minFaan ? ` The computer’s hands must be worth at least ${theirs}.` : "")
  );
}

/** Plain-language summary of the ruleset, rendered in the Rules panel. */
export function ruleNotes(config: RuleConfig = DEFAULT_RULES): RuleNote[] {
  return [
    {
      title: "Tiles",
      body: flowersInPlay(config)
        ? "144 tiles: three suits of 1–9 (Characters 萬, Dots 筒, Bamboo 索) in four copies, " +
          "four Winds and three Dragons in four copies, plus four Flowers and four Seasons as bonus tiles."
        : "136 tiles: three suits of 1–9 (Characters 萬, Dots 筒, Bamboo 索) in four copies, " +
          "four Winds and three Dragons in four copies. This table plays without Flowers and Seasons, " +
          "so no faan is scored for them.",
    },
    {
      title: "Dealing",
      body:
        "Each player receives 13 tiles; the dealer (East) starts with 14 and discards first." +
        (flowersInPlay(config)
          ? " Bonus tiles are revealed immediately and replaced from the back of the wall."
          : ""),
    },
    {
      title: "Turn order",
      body: "Play passes East → South → West → North. Draw one tile, then discard one.",
    },
    {
      title: "End of the wall",
      body: playOutWallInPlay(config)
        ? "Every tile in the wall is played. When the last one has been drawn and discarded without a win, the " +
          "computer player with the most tiles face up, flowers included, is knocked out of the hand. Their hand and " +
          "everything in front of them but their discards is shuffled into a new wall, and play goes on past their " +
          "empty chair. They still pay if somebody wins, and are back for the next hand. Only with all three gone does " +
          "the hand wash out (流局). The last tile drawn and the last discard can each score 海底 / 河底."
        : `The last ${DEAD_WALL_TILES} tiles stay in the wall as a dead wall (尾牌): kong and bonus ` +
          "replacements still come from the back, but nobody draws into it. Once only the dead wall is left, the " +
          "computer player with the most tiles face up is knocked out, and their tiles go back into the wall. The last tile drawn before it can score 海底.",
    },
    {
      title: "Claiming a discard",
      body:
        "Pung and Kong may be claimed by any player; Chow only by the player to the discarder's " +
        "right (the next to play). Priority is Win > Kong > Pung > Chow. A claim skips the players in between.",
    },
    {
      title: "Kongs",
      body:
        "Exposed kong (from a discard), concealed kong (four in hand), and added kong (a fourth tile " +
        "onto your own exposed pung). Each draws a replacement tile from the back of the wall. " +
        "An added kong can be robbed by a player who wins on that tile (搶槓).",
    },
    {
      title: "Winning hand",
      body:
        "Four sets and a pair, or Thirteen Orphans (十三么) / Nine Gates (九蓮寶燈)" +
        (sevenPairsInPlay(config)
          ? `, or — a house rule at this table — Seven Pairs (七對子): seven different pairs, all concealed, ` +
            `worth ${faanFor(config, "sevenPairs")} faan. `
          : ". ") +
        describeMinimum(config) +
        (sacredDiscardInPlay(config)
          ? " Sacred discard (現打), a house rule at this table: you may not win off a discard, or rob a kong, " +
            "on a tile you have thrown yourself this hand. Winning by self-draw is still allowed."
          : ""),
    },
    {
      title: "Limit hands at the deal",
      body:
        "天糊 Heavenly Hand: the dealer wins on the tiles dealt, before anyone has discarded. " +
        "地糊 Earthly Hand: another player wins on the dealer's first discard, or self-draws on their own " +
        "first draw, before anyone has claimed a set or declared a kong. Both score the limit.",
    },
    {
      title: "Payment",
      body:
        "Self-draw (自摸): all three opponents pay the hand's value. " +
        (othersPayHalfInPlay(config)
          ? "Win on a discard: the discarder pays the hand's value, and the two players who did not throw it " +
            "pay half of it each, rounded up. House rules vary; the table can switch this off so the discarder " +
            "alone pays (出銃全包). "
          : "Win on a discard: the discarder alone pays (出銃全包). ") +
        (multipleWinnersInPlay(config)
          ? "When more than one player can win on the same discard, every one who declares is paid " +
            "(雙響, 三響): the discarder pays each of them. "
          : "When more than one player can win on the same discard, only the first after the discarder " +
            "wins (截糊). ") +
        "A washed-out wall (流局) pays nothing.",
    },
    {
      title: "Liability (包)",
      body: liabilityInPlay(config)
        ? "Whoever discards the tile that gives a player their third dragon set, or their fourth set of any " +
          "kind (twelve tiles face up, 十二張落地), pays that player's whole self-drawn win alone — all three " +
          "shares. If it happens more than once, the latest feed is the one that pays. A concealed kong is " +
          "nobody's feed. A win off a discard is paid as any other discard win. House rules vary; the table " +
          "can switch this off."
        : "This table does not play liability (包): a self-drawn win is paid by all three opponents, " +
          "whoever fed the sets.",
    },
    {
      title: "Dealership",
      body:
        "The dealer keeps the deal after winning (連莊); a loss or a washout passes it to the right. " +
        `A game runs ${describeRounds(roundsInGame(config))} — four dealerships each, ` +
        "the round wind moving on once the deal has been all the way round.",
    },
  ];
}

/** The notes for the default ruleset. */
export const RULE_NOTES: RuleNote[] = ruleNotes(DEFAULT_RULES);
