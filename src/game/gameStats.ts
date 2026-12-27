import type { LogEntry } from "./engine";
import { type Seat, isHonor } from "./tiles";

/**
 * What a round is remembered by besides its scores: the sets everyone claimed.
 * Kept by the room for the round in hand and started again with the next.
 */
export interface GameStats {
  /** Sets claimed off a discard, or kongs declared, by every seat, the computer's included. */
  pungs: number[];
  chows: number[];
  kongs: number[];
  /** Those of them that were of Winds or Dragons. Missing from a round begun before it was counted. */
  honors?: number[];
  /** The newest log entry already counted. */
  logSeen: number;
}

/** The counts as everyone may see them. */
export type PublicStats = Omit<GameStats, "logSeen">;

const four = () => [0, 0, 0, 0];

export function emptyStats(): GameStats {
  return {
    pungs: four(),
    chows: four(),
    kongs: four(),
    honors: four(),
    logSeen: 0,
  };
}

/**
 * Count the sets in log entries not counted yet. The log is the one place
 * every claim and kong passes through, the computer's and people's alike.
 */
export function countPlays(stats: GameStats, log: readonly LogEntry[]): void {
  for (const entry of log) {
    if (entry.id <= stats.logSeen) continue;
    stats.logSeen = entry.id;
    const play = entry.play;
    if (!play || entry.seat === null) continue;
    if ((play.kind === "pung" || play.kind === "kong") && isHonor(play.tiles[0])) {
      stats.honors ??= four();
      stats.honors[entry.seat] += 1;
    }
    if (play.kind === "pung") stats.pungs[entry.seat] += 1;
    else if (play.kind === "chow") stats.chows[entry.seat] += 1;
    else if (play.kind === "kong") stats.kongs[entry.seat] += 1;
  }
}

export function publicStats(stats: GameStats): PublicStats {
  const { logSeen: _seen, ...counts } = stats;
  return counts;
}

/** The seats with the most of a count, and how many; nobody when nobody has any. */
export function leaders(counts: readonly number[]): { seats: Seat[]; count: number } {
  const count = Math.max(...counts);
  if (count <= 0) return { seats: [], count: 0 };
  return { seats: ([0, 1, 2, 3] as Seat[]).filter((s) => counts[s] === count), count };
}
