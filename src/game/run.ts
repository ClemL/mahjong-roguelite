/**
 * A run: the rounds one player gets through before missing an objective.
 *
 * A round is one trip of the deal round the table. The player opens it as East
 * and it ends when the deal comes back to them, so each of the four seats has
 * dealt once — more hands than four, since East winning keeps the deal. Each
 * round is an engine game of its own, one wind long: chips, hand numbers and
 * counts start afresh. The objectives do not: each round takes the last one's
 * and raises two, or adds one and raises another. They are judged when the
 * round is over, and missing any then ends the run.
 *
 * Before the first round is dealt the player chooses one of three perks for
 * the run. One that starts with chips from achievements has the shop open
 * beside them, if they would buy anything in it.
 *
 * Every round also brings gems, each of which turns a computer's win away.
 *
 * How hard it is, its tier, is chosen beside the perk. A daily run has neither
 * tiers nor anything from achievements, so that everybody's is the same one.
 *
 * The chips a cleared round is finished with go into the player's purse, to be
 * spent in the shop that is open until the next round is dealt. What it sells
 * lasts as long as the run.
 */
import {
  ACHIEVEMENTS,
  type AchievementId,
  BIG_FISH_FAAN,
  type Found,
  HALFWAY_ROUNDS,
  type Past,
  WHALE_FAAN,
  perksOf,
} from "./achievements";
import { CUTTER_CHIPS, type CharmId, ENVELOPE_CHIPS, EYE_LUCK, HAGGLER_OFF, JEWEL_GEMS, drawCharms } from "./charms";
import { type GameState, createGame } from "./engine";
import type { GameStats } from "./gameStats";
import { type Objective, type ObjectiveProgress, STEPS, drawObjectives, measure, winsOf } from "./objectives";
import { SIGNS } from "./opponents";
import { type ParlorView, drawTalk, openingTalk, rebuiltBy } from "./parlor";
import { NO_PERKS, type Perks } from "./perks";
import { type Chapter, STORY_ROUNDS, chapterOf, storyOf, tableOf } from "./story";
import { type BossRuleId, ECLIPSE_TILES, bossRuleOf } from "./bosses";
import { HARD_BOTS_FROM, HARD_BOT_FAAN, LAST_TIER, TIERS, gemsPerRound, markupAt } from "./tiers";
import { DEFAULT_RULES, MINI_WALL, STARTING_CHIPS, limitFaanFor } from "./rules";
import { type Seat, WINDS } from "./tiles";
import { WON_HANDS_KEPT, type WonHand } from "./tryOn";
import { REROLL_CHIPS, UPGRADES, UPGRADE_IDS, type UpgradeId, drawOffers, mayMiss, priceOf, salePrice } from "./upgrades";

/** Clearing this many rounds, a whole story, wins the run. It can be carried on past that for as long as it lasts. */
export const ROUNDS_TO_WIN = STORY_ROUNDS;

/**
 * `opening` is before round 1, with a perk to choose and nothing dealt yet. `cleared` is
 * between rounds, waiting for the next to be dealt. `lost` is an objective
 * missed; `abandoned` is a run given up.
 */
export type RunStatus = "opening" | "playing" | "cleared" | "lost" | "abandoned";

/** One finished round, as the run keeps it. */
export interface RoundRecord {
  round: number;
  cleared: boolean;
  /** Cleared one objective short, by an upgrade that was used up on it. */
  spared?: boolean;
  objectives: ObjectiveProgress[];
  hands: number;
  wins: number;
  bestFaan: number;
  chips: number;
  /** The same before any hands won outright, which would tell the story nothing about how the round was played. */
  playedTo?: number;
  /** What the story turns on. Missing from rounds settled before there was one. */
  selfDrawn?: number;
  eastWins?: number;
  /** Winning tiles thrown to somebody else. */
  thrown?: number;
}

export interface Run {
  id: string;
  /** Every deal and every objective comes from this, so it stays on the server. */
  seed: number;
  /**
   * Whose progress it counts towards: the player who started it, even if it is
   * finished on another phone. Never sent to either screen.
   */
  profile: string | null;
  startedAt: number;
  endedAt: number | null;
  round: number;
  status: RunStatus;
  objectives: Objective[];
  rounds: RoundRecord[];
  /** Chips brought away from cleared rounds and not spent. Never on the table: every round opens on the same stake. */
  purse: number;
  /** What has been bought, oldest first. */
  upgrades: UpgradeId[];
  /** What the shop has put out, bought or not. Empty while a round is being played. */
  offers: UpgradeId[];
  /** When the shop last opened: with the run, or once a round was cleared. Missing from runs begun before it was kept. */
  shopOpenedAt?: number;
  /**
   * What the player had done before this run, as it was read when it started.
   * Null when it could not be read; missing for a player who keeps no record.
   */
  past?: Past | null;
  /** What that gave the run. Settled at the start, so nothing about a run changes under it. */
  perks?: Perks;
  /** Gems in hand. What a round leaves unspent is kept. Missing from runs begun before there were any. */
  gems?: number;
  /** The perks put out before round 1. Missing from runs begun before there were any. */
  charms?: CharmId[];
  /** The one the player chose. */
  charm?: CharmId | null;
  /** How hard it is, from 0. Missing from runs begun before there was a choice. */
  tier?: number;
  /** The day it is the daily run of, as 2026-12-28. Missing from any other. */
  daily?: string;
  /** How often the shop that is open has been asked for other upgrades. */
  rerolls?: number;
  /** The hands the player has won in it, oldest first, for the shop to try upgrades on. Missing from runs begun before they were kept. */
  wonHands?: WonHand[];
  /** What has been sold back or used up. It is still something the player has come across. */
  sold?: UpgradeId[];
}

/** The run as its screens see it. */
export interface RunView {
  id: string;
  round: number;
  roundsToWin: number;
  /** Where its story is, or null once it has been told. */
  chapter: Chapter | null;
  status: RunStatus;
  /** All of the rounds it takes have been cleared, however the run ends after that. */
  won: boolean;
  objectives: ObjectiveProgress[];
  /** An objective can no longer be met. The round is played out all the same, and judged when it is over. */
  roundLost: boolean;
  rounds: RoundRecord[];
  purse: number;
  upgrades: UpgradeId[];
  offers: UpgradeId[];
  /** Hands won in the run, oldest first, to try them on. Only while the shop is open. */
  wonHands: WonHand[];
  /** What is being said around the shop, while it is open. */
  parlor: ParlorView | null;
  /** What the player's achievements gave this run. */
  perks: Perks;
  /** The same with the run's own perk added, which is what the shop goes by. */
  terms: Perks;
  /** What they had earned before it, or null when that is not known. */
  past: Past | null;
  /** It should have been known: the record could not be read when the run started. */
  pastUnread: boolean;
  /** Everybody they have met and everything they have bought, in this run or before it. */
  found: Found;
  gems: number;
  /** The perks to choose from, while there is still time to. */
  charms: CharmId[];
  charm: CharmId | null;
  tier: number;
  /** The hardest tier that may be chosen, while there is still time to; null when there is nothing to choose. */
  tierOpen: number | null;
  daily: string | null;
  /** What other upgrades would cost to see, while the shop is open. */
  rerollCost: number | null;
  /** The rule the boss bends: known in the last round of the story, and in the shop before it. */
  boss: BossRuleId | null;
}

function mix(seed: number, n: number): number {
  let x = (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0;
  return (x ^ (x >>> 13)) >>> 0;
}

/** `daily` is the day this is the daily run of, which is played without anything achievements unlocked. */
export function newRun(seed: number, profile: string | null, now: number, past?: Past | null, daily?: string): Run {
  const perks = daily ? NO_PERKS : perksOf(past?.earned ?? []);
  return {
    id: `${now.toString(36)}-${mix(seed, 0x7f).toString(36)}`,
    seed,
    profile,
    startedAt: now,
    endedAt: null,
    round: 1,
    status: "opening",
    objectives: drawObjectives(seed, 1),
    rounds: [],
    purse: perks.chips,
    upgrades: [],
    offers: [],
    past,
    perks,
    gems: 0,
    charms: drawCharms(seed),
    charm: null,
    tier: 0,
    ...(daily ? { daily } : {}),
  };
}

/** The boss's own rule, in the one round there is one. */
function bossOf(run: Pick<Run, "seed" | "round">): BossRuleId | null {
  return run.round === STORY_ROUNDS ? bossRuleOf(storyOf(run.seed)) : null;
}

/** The boss is always the last of the three to sit down. */
const BOSS_SEAT: Seat = 3;

/** The first hand of the round the run is on, dealt with the player as East. The round wind follows the round. */
export function createRound(run: Run, seat: Seat): GameState {
  const rule = bossOf(run);
  return createGame({
    seed: mix(run.seed, run.round),
    config: {
      ...DEFAULT_RULES,
      rounds: 1,
      limitFaan: limitFaanFor(run.round),
      miniWall: MINI_WALL - (rule === "eclipse" ? ECLIPSE_TILES : 0),
      ...((run.tier ?? 0) >= LAST_TIER && run.round >= HARD_BOTS_FROM ? { botMinFaan: HARD_BOT_FAAN } : {}),
      ...(rule ? { boss: { seat: BOSS_SEAT, rule } } : {}),
    },
    humanSeat: seat,
    upgrades: run.upgrades,
    charm: run.charm,
    roundWind: WINDS[(run.round - 1) % WINDS.length],
  });
}

export function runWon(run: Run): boolean {
  return run.rounds.filter((r) => r.cleared).length >= ROUNDS_TO_WIN;
}

function progress(run: Run, seat: Seat, state: GameState, stats: GameStats, over: boolean): ObjectiveProgress[] {
  // A run dealt before a kind was dropped may still ask for it; it is let off.
  return run.objectives.filter((o) => o.kind in STEPS).map((o) => measure(o, seat, state, stats, over, run.upgrades));
}

/** Every objective is met, so whatever is left of the round is the player's. */
export function roundIsWon(run: Run, seat: Seat, state: GameState, stats: GameStats): boolean {
  return progress(run, seat, state, stats, false).every((o) => o.status === "met");
}

/** More objectives can no longer be met than may be missed, however the rest of the round goes. */
export function roundIsLost(run: Run, seat: Seat, state: GameState, stats: GameStats): boolean {
  return progress(run, seat, state, stats, false).filter((o) => o.status === "failed").length > mayMiss(run.upgrades);
}

function record(run: Run, seat: Seat, state: GameState, stats: GameStats, cleared: boolean): RoundRecord {
  const played = state.history.filter((h) => !h.outright);
  const wins = played.flatMap((h) => winsOf(h, seat));
  return {
    round: run.round,
    cleared,
    objectives: progress(run, seat, state, stats, true),
    hands: played.length,
    wins: wins.length,
    bestFaan: Math.max(0, ...wins.map((w) => w.faan)),
    chips: STARTING_CHIPS + state.scores[seat],
    playedTo: STARTING_CHIPS + (played.at(-1)?.scores[seat] ?? 0),
    selfDrawn: wins.filter((w) => w.selfDrawn).length,
    eastWins: state.history.filter((h) => h.dealer === seat).flatMap((h) => winsOf(h, seat)).length,
    thrown: state.history.filter((h) => h.type === "win" && h.from === seat).length,
  };
}

/** The round is over: settle every objective, and the run with them. */
export function settleRound(run: Run, seat: Seat, state: GameState, stats: GameStats, now: number): void {
  const missed = progress(run, seat, state, stats, true).filter((o) => o.status !== "met").length;
  const cleared = missed <= mayMiss(run.upgrades);
  const spared = cleared && missed > 0;
  run.rounds = [...run.rounds, { ...record(run, seat, state, stats, cleared), ...(spared ? { spared } : {}) }];
  run.status = cleared ? "cleared" : "lost";
  if (!cleared) {
    run.endedAt = now;
    return;
  }
  if (spared) for (const id of run.upgrades.filter((u) => UPGRADES[u].misses)) giveUp(run, id);
  // Finished in debt, there is nothing to bring away, but nothing is owed either.
  run.purse += Math.max(0, STARTING_CHIPS + state.scores[seat]);
  if (run.charm === "envelope") run.purse += ENVELOPE_CHIPS;
  if (run.charm === "cutter") run.purse += CUTTER_CHIPS * (run.gems ?? 0);
  run.wonHands = [...(run.wonHands ?? []), ...(state.won ?? []).map((hand) => ({ ...hand, round: run.round }))].slice(-WON_HANDS_KEPT);
  run.shopOpenedAt = now;
  run.rerolls = 0;
  run.offers = drawOffers(run.seed, run.round, run.upgrades, shopTerms(run));
}

/**
 * What the shop does for this run: what achievements unlocked, what the tier
 * puts on, and the perk where it is one for the shop. Neither of the last two
 * in the shop before round 1, where both can still be changed once something
 * has been bought.
 */
export function shopTerms({ perks: given = NO_PERKS, charm, status, tier = 0 }: Pick<Run, "perks" | "charm" | "status" | "tier">): Perks {
  if (status === "opening") return given;
  const perks = { ...given, discount: given.discount - markupAt(tier) };
  if (charm === "haggler") return { ...perks, discount: perks.discount + HAGGLER_OFF };
  if (charm === "eye") return { ...perks, luck: perks.luck + EYE_LUCK, offers: perks.offers + 1 };
  return perks;
}

/** The Spoils: a hand is over, and everyone knocked out of it leaves a gem behind. */
export function takeSpoils(run: Run, state: GameState): void {
  if (run.charm === "spoils") run.gems = (run.gems ?? 0) + state.players.filter((p) => p.out).length;
}

/** Nothing is being played, so the shop may be open: between rounds, or before the first. */
export function shopIsOpen({ status }: Pick<Run, "status">): boolean {
  return status === "cleared" || status === "opening";
}

/** Still going, whether or not a round is being played. */
export function isUnderWay(run: Pick<Run, "status">): boolean {
  return run.status === "playing" || shopIsOpen(run);
}

/**
 * Open the shop before round 1, if there is anything in it the run's starting
 * chips would buy. If not it stays shut, and they wait for the first round's.
 */
export function openShop(run: Run, now: number): void {
  // Round 0's stock, so what round 1's shop has does not depend on this one.
  const offers = drawOffers(run.seed, 0, run.upgrades, run.perks);
  if (!offers.some((id) => priceOf(id, shopTerms(run).discount) <= run.purse)) return;
  run.offers = offers;
  run.shopOpenedAt = now;
}

/** Why this perk cannot be chosen, or null if it can. Until round 1 is dealt the choice can be changed. */
export function charmRefusal(run: Pick<Run, "status" | "charms">, id: CharmId): string | null {
  if (run.status !== "opening") return "A perk is chosen before round 1";
  return run.charms?.includes(id) ? null : "That perk is not one of the three";
}

/** The hardest tier this player may choose: the one after the hardest they have won. */
function tierOpenTo(run: Pick<Run, "past" | "daily">): number {
  return run.daily ? 0 : Math.min(LAST_TIER, run.past?.tier ?? 0);
}

/** Why this tier cannot be chosen, or null if it can. As with a perk, it can be changed until round 1 is dealt. */
export function tierRefusal(run: Pick<Run, "status" | "past" | "daily">, tier: unknown): string | null {
  if (run.status !== "opening") return "How hard a run is, is chosen before round 1";
  if (run.daily) return "The daily run is the same for everybody";
  if (!Number.isInteger(tier) || !TIERS[tier as number]) return "There is no such tier";
  return (tier as number) > tierOpenTo(run) ? "Win a run at the tier before it first" : null;
}

/** Set how hard the run is, and what round 1 asks with it. The caller has asked `tierRefusal` first. */
export function setTier(run: Run, tier: number): void {
  run.tier = tier;
  run.objectives = drawObjectives(run.seed, 1, [], tier);
}

/** A perk is still to be chosen before round 1 can be dealt. */
export function charmDue(run: Pick<Run, "status" | "charms" | "charm">): boolean {
  return run.status === "opening" && Boolean(run.charms?.length) && !run.charm;
}

function giveGems(run: Run): void {
  run.gems = (run.gems ?? 0) + gemsPerRound(run.tier ?? 0) + (run.charm === "jewel" ? JEWEL_GEMS : 0);
}

/** Put the perks and the opening shop away, for round 1 to be dealt. */
export function beginRounds(run: Run): void {
  run.status = "playing";
  run.offers = [];
  giveGems(run);
}

/** Why this upgrade cannot be bought right now, or null if it can. */
export function buyRefusal(run: Pick<Run, "status" | "offers" | "upgrades" | "purse" | "perks" | "charm" | "tier">, id: UpgradeId): string | null {
  if (!shopIsOpen(run)) return "The shop is only open between rounds";
  if (run.upgrades.includes(id)) return "You already have that";
  if (!run.offers.includes(id)) return "The shop does not have that";
  return run.purse < priceOf(id, shopTerms(run).discount) ? "You do not have enough chips for that" : null;
}

/** Pay for an upgrade. The caller has asked `buyRefusal` first. */
export function buyUpgrade(run: Run, id: UpgradeId): void {
  run.purse -= priceOf(id, shopTerms(run).discount);
  run.upgrades = [...run.upgrades, id];
}

/** What seeing other upgrades costs now, or null with no shop to see them in. Dearer each time at the same shop. */
export function rerollCost(run: Pick<Run, "status" | "offers" | "rerolls">): number | null {
  return shopIsOpen(run) && run.offers.length > 0 ? REROLL_CHIPS * ((run.rerolls ?? 0) + 1) : null;
}

export function rerollRefusal(run: Run): string | null {
  const cost = rerollCost(run);
  if (cost === null) return "The shop is only open between rounds";
  return run.purse < cost ? "You do not have enough chips for that" : null;
}

/** Pay to have the shop put out others. What was bought at it stays bought. */
export function reroll(run: Run): void {
  run.purse -= rerollCost(run)!;
  run.rerolls = (run.rerolls ?? 0) + 1;
  // Before round 1 it is round 0's stock, as `openShop` has it.
  const round = run.status === "opening" ? 0 : run.round;
  run.offers = drawOffers(run.seed, round, run.upgrades, shopTerms(run), run.rerolls, run.offers);
}

export function sellRefusal(run: Pick<Run, "status" | "upgrades">, id: UpgradeId): string | null {
  if (!shopIsOpen(run)) return "The shop is only open between rounds";
  return run.upgrades.includes(id) ? null : "You do not have that";
}

export function sellUpgrade(run: Run, id: UpgradeId): void {
  run.purse += salePrice(id, shopTerms(run).discount);
  giveUp(run, id);
}

/** It is no longer the run's, though the player has still come across it. */
function giveUp(run: Run, id: UpgradeId): void {
  run.upgrades = run.upgrades.filter((u) => u !== id);
  run.sold = [...new Set([...(run.sold ?? []), id])];
}

export function nextRound(run: Run): void {
  run.round += 1;
  run.status = "playing";
  run.offers = [];
  run.objectives = drawObjectives(run.seed, run.round, run.objectives, run.tier);
  giveGems(run);
}

export function abandonRun(run: Run, seat: Seat, state: GameState, stats: GameStats, now: number): void {
  // Between rounds there is no round in hand to write down.
  if (run.status === "playing") run.rounds = [...run.rounds, record(run, seat, state, stats, false)];
  run.status = "abandoned";
  run.endedAt = now;
}

export function runView(run: Run, seat: Seat, state: GameState, stats: GameStats, now: number): RunView {
  const settled = run.rounds.find((r) => r.round === run.round);
  return {
    id: run.id,
    round: run.round,
    roundsToWin: ROUNDS_TO_WIN,
    chapter: chapterOf(run),
    status: run.status,
    won: runWon(run),
    objectives: settled?.objectives ?? progress(run, seat, state, stats, false),
    roundLost: run.status === "playing" && roundIsLost(run, seat, state, stats),
    rounds: run.rounds,
    purse: run.purse,
    upgrades: run.upgrades,
    offers: shopIsOpen(run) ? run.offers : [],
    wonHands: shopIsOpen(run) ? (run.wonHands ?? []) : [],
    // Before round 1 there is only talk if there is a shop for it to be about.
    parlor: shopIsOpen(run) && run.offers.length > 0
      ? {
          talk: run.status === "opening" ? openingTalk(run) : drawTalk(run),
          rebuilt: rebuiltBy(run, run.status === "opening" ? 0 : run.round),
          openFor: Math.max(0, now - (run.shopOpenedAt ?? now)),
        }
      : null,
    perks: run.perks ?? NO_PERKS,
    terms: shopTerms(run),
    past: run.past ?? null,
    pastUnread: run.past === null,
    found: allFound([run.past?.found, foundIn(run)]),
    gems: run.gems ?? 0,
    charms: run.status === "opening" ? (run.charms ?? []) : [],
    charm: run.charm ?? null,
    tier: run.tier ?? 0,
    tierOpen: run.status === "opening" && !run.daily ? tierOpenTo(run) : null,
    daily: run.daily ?? null,
    rerollCost: rerollCost(run),
    boss: bossOf({ seed: run.seed, round: run.round + (run.status === "cleared" ? 1 : 0) }),
  };
}

/** Who has sat down in this run so far, and what it has bought. */
function foundIn(run: Run): Found {
  // The opening shop comes before anybody sits down, even if the run is given up there.
  const seated = run.status === "opening" || (run.status === "abandoned" && run.rounds.length === 0) ? 0 : run.round;
  const tables = Array.from({ length: seated }, (_, i) => tableOf({ ...run, round: i + 1 }));
  return allFound([{ met: tables.flatMap((table) => table.map((r) => r.sign)), bought: [...run.upgrades, ...(run.sold ?? [])] }]);
}

/** Each of them once, in the order the codex lists them, so the same finds always read the same. */
function allFound(finds: readonly (Found | undefined)[]): Found {
  return {
    met: SIGNS.filter((sign) => finds.some((f) => f?.met.includes(sign))),
    bought: UPGRADE_IDS.filter((id) => finds.some((f) => f?.bought.includes(id))),
  };
}

/** A run as it is kept in the player's progress: what it came to, without how. */
export interface RunSummary {
  id: string;
  startedAt: number;
  endedAt: number | null;
  /** A won run says so from the moment it is won, even while it is carried on. */
  outcome: "playing" | "won" | "lost" | "abandoned";
  roundsCleared: number;
  objectivesMet: number;
  handsPlayed: number;
  handsWon: number;
  bestFaan: number;
  /** What it earned. Missing from runs saved before achievements were kept. */
  achievements?: AchievementId[];
  /** Who was met and what was bought in it. Missing from runs saved before the codex asked. */
  found?: Found;
  /** How hard it was. Missing from the easiest, and from runs saved before there was a choice. */
  tier?: number;
  /** The day it was the daily run of. */
  daily?: string;
  /** What it was played with: its perk and what it owned at the last save. Missing, with all that follows, from runs saved before the history asked. */
  charm?: CharmId | null;
  upgrades?: UpgradeId[];
  /** The round it was in, and the chips the last round it finished ended on. */
  round?: number;
  chips?: number;
  /** What it was lost for. */
  missed?: Pick<Objective, "kind" | "target">[];
}

export function summarize(run: Run, achievements: AchievementId[] = []): RunSummary {
  const sum = (of: (r: RoundRecord) => number) => run.rounds.reduce((n, r) => n + of(r), 0);
  const last = run.rounds.at(-1);
  return {
    id: run.id,
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    outcome: runWon(run) ? "won" : run.status === "lost" || run.status === "abandoned" ? run.status : "playing",
    roundsCleared: run.rounds.filter((r) => r.cleared).length,
    objectivesMet: sum((r) => r.objectives.filter((o) => o.status === "met").length),
    handsPlayed: sum((r) => r.hands),
    handsWon: sum((r) => r.wins),
    bestFaan: Math.max(0, ...run.rounds.map((r) => r.bestFaan)),
    achievements,
    found: foundIn(run),
    ...(run.tier ? { tier: run.tier } : {}),
    ...(run.daily ? { daily: run.daily } : {}),
    charm: run.charm ?? null,
    upgrades: run.upgrades,
    round: run.round,
    ...(last ? { chips: last.chips } : {}),
    ...(run.status === "lost" && last
      ? { missed: last.objectives.filter((o) => o.status !== "met").map(({ kind, target }) => ({ kind, target })) }
      : {}),
  };
}

/** Everything a player has done, added up from their runs. */
export interface ProgressTotals {
  runs: number;
  runsWon: number;
  /** The most rounds cleared in one run. */
  bestRound: number;
  roundsCleared: number;
  objectivesMet: number;
  handsPlayed: number;
  handsWon: number;
  bestFaan: number;
  /** The hardest tier a run has been won at, or null before one has. */
  hardestWon: number | null;
}

/** The hardest tier these runs won, or -1 for none. */
const hardestWon = (runs: readonly RunSummary[]) =>
  runs.reduce((n, r) => (r.outcome === "won" ? Math.max(n, r.tier ?? 0) : n), -1);

/** How a player has done at the daily run of one day. */
export interface DailyBest {
  day: string;
  tries: number;
  roundsCleared: number;
  objectivesMet: number;
  won: boolean;
}

/** The tries at one day's daily run, best first: by rounds cleared, then by objectives met on the way. */
export function dailyTries(runs: readonly RunSummary[], day: string): RunSummary[] {
  return runs.filter((r) => r.daily === day).sort((a, b) => b.roundsCleared - a.roundsCleared || b.objectivesMet - a.objectivesMet);
}

/** The best of a day's tries. Null before the first. */
export function dailyBest(runs: readonly RunSummary[], day: string): DailyBest | null {
  const tries = dailyTries(runs, day);
  const [best] = tries;
  return best
    ? { day, tries: tries.length, roundsCleared: best.roundsCleared, objectivesMet: best.objectivesMet, won: best.outcome === "won" }
    : null;
}

export function totals(runs: readonly RunSummary[]): ProgressTotals {
  const sum = (of: (r: RunSummary) => number) => runs.reduce((n, r) => n + of(r), 0);
  const most = (of: (r: RunSummary) => number) => runs.reduce((n, r) => Math.max(n, of(r)), 0);
  return {
    runs: runs.length,
    runsWon: runs.filter((r) => r.outcome === "won").length,
    bestRound: most((r) => r.roundsCleared),
    roundsCleared: sum((r) => r.roundsCleared),
    objectivesMet: sum((r) => r.objectivesMet),
    handsPlayed: sum((r) => r.handsPlayed),
    handsWon: sum((r) => r.handsWon),
    bestFaan: most((r) => r.bestFaan),
    hardestWon: hardestWon(runs) < 0 ? null : hardestWon(runs),
  };
}

/** What a run's figures show it earned, whether or not it was kept with them: older runs count too. */
function shownBy(run: RunSummary): AchievementId[] {
  const shown: [AchievementId, boolean][] = [
    ["offTheMark", run.handsWon > 0],
    ["bigFish", run.bestFaan >= BIG_FISH_FAAN],
    ["whale", run.bestFaan >= WHALE_FAAN],
    ["halfway", run.roundsCleared >= HALFWAY_ROUNDS],
    ["storysEnd", run.outcome === "won"],
  ];
  return shown.filter(([, earned]) => earned).map(([id]) => id);
}

/** Everything the runs on record have earned a player, and what counts towards the rest. */
export function pastOf(runs: readonly RunSummary[]): Past {
  const { roundsCleared, handsWon } = totals(runs);
  const counts = { roundsCleared, handsWon };
  const earned = new Set(runs.flatMap((run) => [...(run.achievements ?? []), ...shownBy(run)]));
  return {
    ...counts,
    earned: ACHIEVEMENTS.filter(({ id, goal }) => earned.has(id) || (goal && counts[goal.count] >= goal.of)).map((a) => a.id),
    found: allFound(runs.map((run) => run.found)),
    tier: Math.min(LAST_TIER, hardestWon(runs) + 1),
  };
}
