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
  /** What this round did to it: brought it in, or raised it. Neither, for one carried over as it was. */
  change?: "new" | "up";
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

/** One step of an objective: what it asks, and the first round that may ask it. */
type Step = readonly [target: number, from: number];

/**
 * Each kind, a step at a time. A run opens on three and raises them from round
 * to round, so what a step waits for is what keeps a round from asking too much
 * at once. What upgrades help with, a big hand and the chips it pays, comes
 * early; winning more often, which they do nothing for, comes late, and the two
 * that lean hardest on luck stay out until the last round of a story.
 *
 * Balanced on simulated rounds with the greedy computer in the player's chair,
 * which plays for nothing but its hand. The README lists what it clears;
 * someone playing towards the goals does better.
 */
export const STEPS: Record<ObjectiveKind, readonly Step[]> = {
  winHands: [[1, 1], [2, 7], [3, 10]],
  bigHand: [[2, 3], [3, 5], [4, 7]],
  selfDraw: [[1, 8], [2, 11]],
  eastWin: [[1, 8], [2, 11]],
  chips: [[70, 1], [75, 1], [80, 2], [85, 3], [90, 4], [95, 5], [100, 6], [105, 7], [110, 8]],
  claims: [[2, 1], [3, 1], [4, 3], [5, 5], [6, 7], [7, 9]],
  safeHands: [[4, 1], [3, 2], [2, 4], [1, 7], [0, 10]],
  place: [[3, 1], [2, 5], [1, 8]],
};

/** Smaller is harder. */
const FEWER: readonly ObjectiveKind[] = ["safeHands", "place"];

/** Both come down to the luck of the draw, so a run has one of them until its story is over. */
const LUCKY: readonly ObjectiveKind[] = ["selfDraw", "eastWin"];
const LUCKY_TOGETHER_FROM = 9;

/** How many objectives a run opens with. */
export const OPENING_OBJECTIVES = 3;

/** The next step up for an objective, or null if this round may not ask for more. */
export function raised({ kind, target }: Objective, round: number): Objective | null {
  const next = STEPS[kind].find(([t]) => (FEWER.includes(kind) ? t < target : t > target));
  return next && next[1] <= round ? { kind, target: next[0], change: "up" } : null;
}

// Listed in one order whatever order they were drawn in, so a round reads the same way each time.
const inOrder = (list: Objective[]) =>
  list.sort((a, b) => OBJECTIVE_KINDS.indexOf(a.kind) - OBJECTIVE_KINDS.indexOf(b.kind));

/**
 * The objectives for a round of a run. Round 1 has three. Every later round
 * takes the last one's and either raises two of them, or brings in a new one
 * and raises another. Past the point where there is nothing left to raise or
 * bring in, it does as much of that as it can.
 *
 * Drawn from the run's own seed, so the same run always asks the same things
 * and another run asks others; never two of a kind in one round.
 */
export function drawObjectives(seed: number, round: number, last: readonly Objective[] = []): Objective[] {
  const rng = createRng((seed ^ Math.imul(round, 0x9e3779b1)) >>> 0);
  const take = <T>(from: T[]): T[] => from.splice(Math.floor(rng.next() * from.length), 1);
  const has = (kind: ObjectiveKind) => last.some((o) => o.kind === kind);
  const fresh = OBJECTIVE_KINDS.filter(
    (kind) =>
      !has(kind) &&
      STEPS[kind][0][1] <= round &&
      !(round < LUCKY_TOGETHER_FROM && LUCKY.includes(kind) && LUCKY.some(has)),
  ).map((kind): Objective => ({ kind, target: STEPS[kind][0][0], change: "new" }));

  if (last.length === 0) {
    // Everything is new in round 1, so nothing needs to say so.
    return inOrder(Array.from({ length: OPENING_OBJECTIVES }, () => take(fresh)[0]).map(({ kind, target }) => ({ kind, target })));
  }
  const higher = last.flatMap((o) => raised(o, round) ?? []);
  const adds = fresh.length > 0 && (higher.length < 2 || rng.next() < 0.5);
  const changed = [...(adds ? take(fresh) : take(higher)), ...take(higher)];
  const kept = last.filter((o) => !changed.some((c) => c.kind === o.kind)).map(({ kind, target }) => ({ kind, target }));
  return inOrder([...kept, ...changed]);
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

/** The same in a few words, for the strip over a phone's hand, where six of them have to fit. */
export function objectiveShort({ kind, target }: Objective): string {
  switch (kind) {
    case "winHands":
      return `Win ${target} hand${target === 1 ? "" : "s"}`;
    case "bigHand":
      return `Win with ${target}+ faan`;
    case "selfDraw":
      return target === 1 ? "Win on your own draw" : `${target} wins on your own draw`;
    case "eastWin":
      return target === 1 ? "Win as East" : `${target} wins as East`;
    case "chips":
      return `End on ${target}+ chips`;
    case "claims":
      return `Claim ${target} sets`;
    case "safeHands":
      return target === 0 ? "Throw no winning tile" : `Throw ${target} winning tile${target === 1 ? "" : "s"} at most`;
    case "place":
      return `End ${["", "1st", "1st or 2nd", "3rd or better"][target] ?? `${target}th or better`}`;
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
