import "server-only";

import { type ProgressTotals, type RunSummary, totals } from "@/game/run";
import { command, regularCreds } from "./redis";

/**
 * What a player keeps from run to run, in the deployment's regular database —
 * the table's own is gone three days after it was made.
 *
 *   mahjong:progress:<profile>  hash of run id → JSON of the run's summary
 *
 * A run is written over itself as it goes on, so saving the same run twice
 * changes nothing and a retry is always safe. Totals are added up when read
 * rather than kept beside the runs, where the two could come to disagree.
 *
 * A profile is a random id the phone made up and keeps to itself. Holding it is
 * what lets a phone read the progress, so it is never put in a view, and
 * never shown.
 */
const progressKey = (profile: string) => `mahjong:progress:${profile}`;

/** Long enough that a save never holds the table up for long; it is tried again later. */
const TIMEOUT_MS = 3_000;

const PROFILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function validProfile(value: unknown): string | null {
  return typeof value === "string" && PROFILE.test(value) ? value : null;
}

function memory(): Map<string, Map<string, string>> {
  const holder = globalThis as { __mahjongProgress?: Map<string, Map<string, string>> };
  return (holder.__mahjongProgress ??= new Map());
}

/** Whether progress outlives this process: false on a laptop with no database configured. */
export function progressIsKept(): boolean {
  return regularCreds() !== null;
}

export async function saveRun(profile: string, run: RunSummary): Promise<void> {
  const creds = regularCreds();
  const value = JSON.stringify(run);
  if (creds) {
    await command(creds, ["HSET", progressKey(profile), run.id, value], TIMEOUT_MS);
    return;
  }
  const runs = memory().get(profile) ?? new Map<string, string>();
  runs.set(run.id, value);
  memory().set(profile, runs);
}

export interface Progress {
  totals: ProgressTotals;
  /** The latest runs, newest first. */
  recent: RunSummary[];
  /** False when nothing keeps it past this server's restart. */
  kept: boolean;
}

const RECENT_RUNS = 10;

export async function readProgress(profile: string): Promise<Progress> {
  const creds = regularCreds();
  const values = creds
    ? ((await command(creds, ["HVALS", progressKey(profile)], TIMEOUT_MS)) as string[] | null) ?? []
    : [...(memory().get(profile)?.values() ?? [])];
  const runs = values.map((v) => JSON.parse(v) as RunSummary).sort((a, b) => b.startedAt - a.startedAt);
  return { totals: totals(runs), recent: runs.slice(0, RECENT_RUNS), kept: creds !== null };
}
