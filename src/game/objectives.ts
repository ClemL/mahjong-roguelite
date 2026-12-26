/**
 * What a round of a run asks of the player.
 *
 * Every objective is measured over one round, from what the engine and the
 * room already keep: the hands settled, the chips, and the sets claimed.
 * Nothing here is counted separately, so an objective can never disagree with
 * the score sheet.
 *
 * Pure and serializable: a round's objectives are kept as `{ kind, target }`
 * and everything said about them is worked out from that.
 */
import type { GameState, HandRecord } from "./engine";
import type { GameStats } from "./gameStats";
import { createRng } from "./rng";
import { STARTING_CHIPS } from "./rules";
import type { Seat } from "./tiles";

export const OBJECTIVE_KINDS = [
  "winHands",
  "bigHand",
  "selfDraw",
  "eastWin",
  "chips",
  "claims",
  "safeHands",
  "place",
] as const;

export type ObjectiveKind = (typeof OBJECTIVE_KINDS)[number];

export interface Objective {
  kind: ObjectiveKind;
  target: number;
}

/** `open` can still go either way; `failed` cannot be put right this round. */
export type ObjectiveStatus = "open" | "met" | "failed";

export interface ObjectiveProgress extends Objective {
  title: string;
  /** Where it stands, in words: "1 of 2". */
  progress: string;
  status: ObjectiveStatus;
  /**
   * For the ones only settled when the round ends: whether it would be met if
   * the round ended now. Null for the rest.
   */
  onTrack: boolean | null;
}

/**
 * The target each kind sets, by round, staying on the last one past the end.
 * Null is a round it is not asked in: round 1 opens with something simple, and
 * the two that lean hardest on luck wait for round 3.
 *
 * Balanced on 603 simulated rounds with the greedy computer in the player's
 * chair, which plays for nothing but its hand. It clears 86% of round 1s, then
 * the shares the README lists; someone playing towards the goals does better.
 */
export const TARGETS: Record<ObjectiveKind, readonly (number | null)[]> = {
  winHands: [1, 1, 1, 1, 2, 2, 3],
  bigHand: [null, 2, 2, 3, 3, 3, 4],
  selfDraw: [null, null, 1, 1, 1, 1, 2],
  eastWin: [null, null, 1, 1, 1, 1, 2],
  chips: [80, 90, 90, 95, 100, 105, 115],
  claims: [3, 3, 4, 4, 5, 5, 6],
  safeHands: [null, 2, 2, 2, 1, 1, 0],
  place: [3, 3, 3, 2, 2, 2, 1],
};

/** Both come down to the luck of the draw, so a round asks for one of them until it has to ask for nearly everything. */
const LUCKY: readonly ObjectiveKind[] = ["selfDraw", "eastWin"];
const LUCKY_TOGETHER_FROM = 5;

export function targetFor(kind: ObjectiveKind, round: number): number | null {
  const steps = TARGETS[kind];
  return steps[Math.min(Math.max(1, round), steps.length) - 1];
}

/** How many objectives a round sets: one more each round, until there are no more kinds to ask for. */
export function objectiveCount(round: number): number {
  return Math.min(Math.max(1, round), OBJECTIVE_KINDS.length);
}

/**
 * The objectives for a round of a run. Drawn from the run's own seed, so the
 * same run always asks the same things and another run asks others; never two
 * of a kind in one round.
 */
export function drawObjectives(seed: number, round: number): Objective[] {
  const rng = createRng((seed ^ Math.imul(round, 0x9e3779b1)) >>> 0);
  let pool = OBJECTIVE_KINDS.filter((kind) => targetFor(kind, round) !== null);
  const drawn: Objective[] = [];
  while (drawn.length < objectiveCount(round) && pool.length > 0) {
    const kind = pool[Math.floor(rng.next() * pool.length)];
    drawn.push({ kind, target: targetFor(kind, round)! });
    pool = pool.filter(
      (k) => k !== kind && !(round < LUCKY_TOGETHER_FROM && LUCKY.includes(kind) && LUCKY.includes(k)),
    );
  }
  // Listed in one order whatever order they were drawn in, so a round reads the same way each time.
  return drawn.sort((a, b) => OBJECTIVE_KINDS.indexOf(a.kind) - OBJECTIVE_KINDS.indexOf(b.kind));
}

const PLACES = ["", "first", "first or second", "third or better"];

export function objectiveTitle({ kind, target }: Objective): string {
  switch (kind) {
    case "winHands":
      return target === 1 ? "Win a hand" : `Win ${target} hands`;
    case "bigHand":
      return `Win a hand worth ${target} faan or more`;
    case "selfDraw":
      return target === 1 ? "Win on a tile you drew yourself" : `Win ${target} hands on tiles you drew yourself`;
    case "eastWin":
      return target === 1 ? "Win a hand while you are East" : `Win ${target} hands while you are East`;
    case "chips":
      return `Finish the round with ${target} chips or more`;
    case "claims":
      return `Make ${target} sets from discards or kongs`;
    case "safeHands":
      if (target === 0) return "Never throw a winning tile";
      return target === 1
        ? "Throw no more than one winning tile"
        : `Throw no more than ${target} winning tiles`;
    case "place":
      return `Finish the round ${PLACES[target] ?? `${target}th or better`} on chips`;
  }
}

/** Every win a hand record holds for one seat, with what it was worth and whether it was self-drawn. */
export function winsOf(record: HandRecord, seat: Seat): { faan: number; selfDrawn: boolean }[] {
  if (record.type !== "win") return [];
  const wins: { faan: number; selfDrawn: boolean }[] = [];
  if (record.winner === seat) wins.push({ faan: record.faan ?? 0, selfDrawn: record.from === null });
  for (const other of record.alsoWon ?? []) {
    if (other.winner === seat) wins.push({ faan: other.faan, selfDrawn: false });
  }
  return wins;
}

/**
 * Where one objective stands. `over` is whether the round has finished: the
 * ones about how it ends are only settled then, and anything still short is
 * missed.
 */
export function measure(
  objective: Objective,
  seat: Seat,
  state: GameState,
  stats: GameStats,
  over: boolean,
): ObjectiveProgress {
  const { kind, target } = objective;
  const done = { ...objective, title: objectiveTitle(objective) };
  /** Something to reach: met the moment it is, and missed only by the round running out. */
  const reach = (value: number, progress = `${Math.min(value, target)} of ${target}`): ObjectiveProgress => ({
    ...done,
    progress,
    status: value >= target ? "met" : over ? "failed" : "open",
    onTrack: null,
  });
  /** Something about how the round ends: only the end settles it. */
  const finish = (ok: boolean, progress: string): ObjectiveProgress => ({
    ...done,
    progress,
    status: over ? (ok ? "met" : "failed") : "open",
    onTrack: over ? null : ok,
  });
  const wins = state.history.flatMap((h) => winsOf(h, seat));

  switch (kind) {
    case "winHands":
      return reach(wins.length);
    case "bigHand": {
      const best = Math.max(0, ...wins.map((w) => w.faan));
      return reach(best, wins.length > 0 ? `best so far ${best} faan` : "no win yet");
    }
    case "selfDraw":
      return reach(wins.filter((w) => w.selfDrawn).length);
    case "eastWin":
      return reach(state.history.filter((h) => h.dealer === seat).flatMap((h) => winsOf(h, seat)).length);
    case "chips": {
      const chips = STARTING_CHIPS + state.scores[seat];
      return finish(chips >= target, `${chips} now`);
    }
    case "claims":
      return reach(stats.pungs[seat] + stats.chows[seat] + stats.kongs[seat]);
    case "safeHands": {
      const thrown = state.history.filter((h) => h.type === "win" && h.from === seat).length;
      // Too many is too many, however long the round has left.
      if (thrown > target) return { ...done, progress: `${thrown} thrown`, status: "failed", onTrack: null };
      return finish(true, `${thrown} thrown`);
    }
    case "place": {
      const place = 1 + state.scores.filter((s) => s > state.scores[seat]).length;
      return finish(place <= target, `${["", "1st", "2nd", "3rd", "4th"][place]} now`);
    }
  }
}
