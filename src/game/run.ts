/**
 * A run: the rounds one player gets through before missing an objective.
 *
 * A round is one trip of the deal round the table. The player opens it as East
 * and it ends when the deal comes back to them, so each of the four seats has
 * dealt once — more hands than four, since East winning keeps the deal. Each
 * round is an engine game of its own, one wind long: chips, hand numbers and
 * counts start afresh. The objectives do not: each round takes the last one's
 * and raises two, or adds one and raises another. Missing any ends the run.
 *
 * The chips a cleared round is finished with go into the player's purse, to be
 * spent in the shop that is open until the next round is dealt. What it sells
 * lasts as long as the run.
 */
import { type GameState, createGame } from "./engine";
import type { GameStats } from "./gameStats";
import { type Objective, type ObjectiveProgress, drawObjectives, measure, winsOf } from "./objectives";
import { type ParlorView, drawTalk, rebuiltBy } from "./parlor";
import { type Chapter, STORY_ROUNDS, chapterOf } from "./story";
import { DEFAULT_RULES, STARTING_CHIPS } from "./rules";
import { type Seat, WINDS } from "./tiles";
import { UPGRADES, type UpgradeId, drawOffers } from "./upgrades";

/** Clearing this many rounds, a whole story, wins the run. It can be carried on past that for as long as it lasts. */
export const ROUNDS_TO_WIN = STORY_ROUNDS;

/**
 * `cleared` is between rounds, waiting for the next to be dealt. `lost` is an
 * objective missed; `abandoned` is a run given up.
 */
export type RunStatus = "playing" | "cleared" | "lost" | "abandoned";

/** One finished round, as the run keeps it. */
export interface RoundRecord {
  round: number;
  cleared: boolean;
  objectives: ObjectiveProgress[];
  hands: number;
  wins: number;
  bestFaan: number;
  chips: number;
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
  /** When the last cleared round was settled, and the shop opened. Missing from runs begun before it was kept. */
  shopOpenedAt?: number;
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
  /**
   * An objective has been missed with hands still to play: the round ends with
   * this hand's result.
   */
  roundLost: boolean;
  rounds: RoundRecord[];
  purse: number;
  upgrades: UpgradeId[];
  offers: UpgradeId[];
  /** What is being said around the shop, while it is open. */
  parlor: ParlorView | null;
}

function mix(seed: number, n: number): number {
  let x = (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0;
  return (x ^ (x >>> 13)) >>> 0;
}

export function newRun(seed: number, profile: string | null, now: number): Run {
  return {
    id: `${now.toString(36)}-${mix(seed, 0x7f).toString(36)}`,
    seed,
    profile,
    startedAt: now,
    endedAt: null,
    round: 1,
    status: "playing",
    objectives: drawObjectives(seed, 1),
    rounds: [],
    purse: 0,
    upgrades: [],
    offers: [],
  };
}

/** The first hand of the round the run is on, dealt with the player as East. The round wind follows the round. */
export function createRound(run: Run, seat: Seat): GameState {
  return createGame({
    seed: mix(run.seed, run.round),
    config: { ...DEFAULT_RULES, rounds: 1 },
    humanSeat: seat,
    upgrades: run.upgrades,
    roundWind: WINDS[(run.round - 1) % WINDS.length],
  });
}

export function runWon(run: Run): boolean {
  return run.rounds.filter((r) => r.cleared).length >= ROUNDS_TO_WIN;
}

function progress(run: Run, seat: Seat, state: GameState, stats: GameStats, over: boolean): ObjectiveProgress[] {
  return run.objectives.map((o) => measure(o, seat, state, stats, over));
}

/** An objective can no longer be met, however the rest of the round goes. */
export function roundIsLost(run: Run, seat: Seat, state: GameState, stats: GameStats): boolean {
  return progress(run, seat, state, stats, false).some((o) => o.status === "failed");
}

function record(run: Run, seat: Seat, state: GameState, stats: GameStats, cleared: boolean): RoundRecord {
  const wins = state.history.flatMap((h) => winsOf(h, seat));
  return {
    round: run.round,
    cleared,
    objectives: progress(run, seat, state, stats, true),
    hands: state.history.length,
    wins: wins.length,
    bestFaan: Math.max(0, ...wins.map((w) => w.faan)),
    chips: STARTING_CHIPS + state.scores[seat],
    selfDrawn: wins.filter((w) => w.selfDrawn).length,
    eastWins: state.history.filter((h) => h.dealer === seat).flatMap((h) => winsOf(h, seat)).length,
    thrown: state.history.filter((h) => h.type === "win" && h.from === seat).length,
  };
}

/** The deal has come back to the player: settle every objective, and the run with them. */
export function settleRound(run: Run, seat: Seat, state: GameState, stats: GameStats, now: number): void {
  const cleared = progress(run, seat, state, stats, true).every((o) => o.status === "met");
  run.rounds = [...run.rounds, record(run, seat, state, stats, cleared)];
  run.status = cleared ? "cleared" : "lost";
  if (!cleared) {
    run.endedAt = now;
    return;
  }
  // Finished in debt, there is nothing to bring away, but nothing is owed either.
  run.purse += Math.max(0, STARTING_CHIPS + state.scores[seat]);
  run.shopOpenedAt = now;
  run.offers = drawOffers(run.seed, run.round, run.upgrades);
}

/** Why this upgrade cannot be bought right now, or null if it can. */
export function buyRefusal(run: Pick<Run, "status" | "offers" | "upgrades" | "purse">, id: UpgradeId): string | null {
  if (run.status !== "cleared") return "The shop is only open between rounds";
  if (run.upgrades.includes(id)) return "You already have that";
  if (!run.offers.includes(id)) return "The shop does not have that";
  return run.purse < UPGRADES[id].price ? "You do not have enough chips for that" : null;
}

/** Pay for an upgrade. The caller has asked `buyRefusal` first. */
export function buyUpgrade(run: Run, id: UpgradeId): void {
  run.purse -= UPGRADES[id].price;
  run.upgrades = [...run.upgrades, id];
}

export function nextRound(run: Run): void {
  run.round += 1;
  run.status = "playing";
  run.offers = [];
  run.objectives = drawObjectives(run.seed, run.round, run.objectives);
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
    offers: run.status === "cleared" ? run.offers : [],
    parlor:
      run.status === "cleared"
        ? { talk: drawTalk(run), rebuilt: rebuiltBy(run), openFor: Math.max(0, now - (run.shopOpenedAt ?? now)) }
        : null,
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
}

export function summarize(run: Run): RunSummary {
  const sum = (of: (r: RoundRecord) => number) => run.rounds.reduce((n, r) => n + of(r), 0);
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
  };
}
