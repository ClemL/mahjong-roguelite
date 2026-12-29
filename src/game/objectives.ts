/**
 * What a round of a run asks of the player.
 *
 * Every objective is something to reach, never something about how the round
 * ends: once all of them are met, the hands left are the player's outright.
 * Each is measured over one round, from what the engine and the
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
import { extraOpening, extraRaises } from "./tiers";
import { STARTING_CHIPS } from "./rules";
import { type RoundTally, UPGRADES, type UpgradeId, helpersOf } from "./upgrades";
import type { Seat } from "./tiles";

export const OBJECTIVE_KINDS = [
  "winHands",
  "bigHand",
  "selfDraw",
  "eastWin",
  "chips",
  "claims",
  "chows",
  "pungs",
  "honors",
  "safeHands",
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
  /** Upgrades that have moved it on. */
  by?: UpgradeId[];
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
  chips: [[104, 1], [108, 2], [112, 3], [120, 4], [130, 5], [140, 6], [150, 7], [160, 8]],
  claims: [[2, 1], [3, 1], [4, 3], [5, 5], [6, 7], [7, 9]],
  chows: [[1, 3], [2, 4], [3, 6], [4, 9]],
  pungs: [[1, 4], [2, 5], [3, 8]],
  honors: [[1, 1], [2, 6], [3, 11]],
  safeHands: [[1, 1], [2, 2], [3, 4]],
};

/** Both come down to the luck of the draw, so a run has one of them until its story is over. */
const LUCKY: readonly ObjectiveKind[] = ["selfDraw", "eastWin"];
const LUCKY_TOGETHER_FROM = 9;

/** How many objectives a run opens with. */
export const OPENING_OBJECTIVES = 3;

/** The next step up for an objective, or null if this round may not ask for more. */
export function raised({ kind, target }: Objective, round: number): Objective | null {
  const next = STEPS[kind].find(([t]) => t > target);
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
 * and another run asks others; never two of a kind in one round. A harder tier
 * opens on more, and raises more: what it adds is drawn last, so the rest of
 * round 1 is what an easier one asks.
 */
export function drawObjectives(seed: number, round: number, last: readonly Objective[] = [], tier = 0): Objective[] {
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
    return inOrder(Array.from({ length: OPENING_OBJECTIVES + extraOpening(tier) }, () => take(fresh)[0]).map(({ kind, target }) => ({ kind, target })));
  }
  const higher = last.flatMap((o) => raised(o, round) ?? []);
  const adds = fresh.length > 0 && (higher.length < 2 || rng.next() < 0.5);
  const changed = [...(adds ? take(fresh) : take(higher)), ...take(higher)];
  for (let more = extraRaises(tier, round); more > 0; more--) changed.push(...take(higher));
  const kept = last.filter((o) => !changed.some((c) => c.kind === o.kind)).map(({ kind, target }) => ({ kind, target }));
  return inOrder([...kept, ...changed]);
}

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
      return `Reach ${target} chips`;
    case "claims":
      return `Make ${target} sets from discards or kongs`;
    case "chows":
      return target === 1 ? "Claim a chow" : `Claim ${target} chows`;
    case "pungs":
      return target === 1 ? "Make a pung or kong" : `Make ${target} pungs or kongs`;
    case "honors":
      return target === 1 ? "Make a pung or kong of Winds or Dragons" : `Make ${target} pungs or kongs of Winds or Dragons`;
    case "safeHands":
      return target === 1 ? "Finish a hand without throwing the winning tile" : `Finish ${target} hands without throwing the winning tile`;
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
      return `Reach ${target} chips`;
    case "claims":
      return `Claim ${target} sets`;
    case "chows":
      return target === 1 ? "Claim a chow" : `Claim ${target} chows`;
    case "pungs":
      return target === 1 ? "Claim a pung or kong" : `Claim ${target} pungs or kongs`;
    case "honors":
      return target === 1 ? "Claim a Wind or Dragon set" : `Claim ${target} Wind or Dragon sets`;
    case "safeHands":
      return target === 1 ? "A safe hand" : `${target} safe hands`;
  }
}

/**
 * Every win a hand record holds for one seat, with what it was worth and whether
 * it was self-drawn. One won outright was never played, so it earns nothing.
 */
export function winsOf(record: HandRecord, seat: Seat): { faan: number; selfDrawn: boolean }[] {
  if (record.type !== "win" || record.outright) return [];
  const wins: { faan: number; selfDrawn: boolean }[] = [];
  if (record.winner === seat) wins.push({ faan: record.faan ?? 0, selfDrawn: record.from === null });
  for (const other of record.alsoWon ?? []) {
    if (other.winner === seat) wins.push({ faan: other.faan, selfDrawn: false });
  }
  return wins;
}

/**
 * Where one objective stands. Each is met the moment it is reached. `over` is
 * whether the round has finished: anything still short is missed then. What
 * the player owns may count some of it again.
 */
export function measure(
  objective: Objective,
  seat: Seat,
  state: GameState,
  stats: GameStats,
  over: boolean,
  owned: readonly UpgradeId[] = [],
): ObjectiveProgress {
  const { kind, target } = objective;
  const played = state.history.filter((h) => !h.outright);
  const wins = played.flatMap((h) => winsOf(h, seat));
  const tally: RoundTally = {
    wins: wins.length,
    selfDrawn: wins.filter((w) => w.selfDrawn).length,
    eastWins: played.filter((h) => h.dealer === seat).flatMap((h) => winsOf(h, seat)).length,
    chows: stats.chows[seat],
    pungs: stats.pungs[seat],
    kongs: stats.kongs[seat],
    honors: stats.honors?.[seat] ?? 0,
  };
  const helpers = helpersOf(kind, owned);
  const adds = (id: UpgradeId) => UPGRADES[id].helps![kind]!(tally);
  const extra = helpers.reduce((sum, id) => sum + adds(id), 0);
  const by = helpers.filter((id) => adds(id) > 0);
  const reach = (value: number, progress = `${Math.min(value, target)} of ${target}`, gone = false): ObjectiveProgress => ({
    ...objective,
    title: objectiveTitle(objective),
    progress,
    status: value >= target ? "met" : over || gone ? "failed" : "open",
    ...(by.length > 0 ? { by } : {}),
  });

  switch (kind) {
    case "winHands":
      return reach(tally.wins + extra);
    case "bigHand": {
      const best = Math.max(0, ...wins.map((w) => w.faan));
      return reach(best, wins.length > 0 ? `best so far ${best} faan` : "no win yet");
    }
    case "selfDraw":
      return reach(tally.selfDrawn + extra);
    case "eastWin": {
      // The deal does not come back within a round, so once it has passed on that was that.
      const passed = helpers.length === 0 && (state.dealer !== seat || (state.phase === "handOver" && !state.result?.dealerKeeps));
      return reach(tally.eastWins + extra, undefined, passed);
    }
    case "chips": {
      const most = STARTING_CHIPS + Math.max(0, ...played.map((h) => h.scores[seat]));
      const now = STARTING_CHIPS + (played.at(-1)?.scores[seat] ?? 0);
      // Chips that only count here are kept apart from the ones the player can see on the table.
      return reach(most + extra, most >= target ? `reached ${most}` : extra > 0 ? `${now} now, and ${extra} counted` : `${now} now`);
    }
    case "claims":
      return reach(tally.pungs + tally.chows + tally.kongs + extra);
    case "chows":
      return reach(tally.chows + extra);
    case "pungs":
      return reach(tally.pungs + tally.kongs + extra);
    case "honors":
      return reach(tally.honors + extra);
    case "safeHands":
      return reach(played.filter((h) => h.type !== "win" || h.from !== seat).length);
  }
}
