import "server-only";

import { RoomError } from "@/game/room";
import { command, regularCreds } from "./redis";

/**
 * Request throttling on the calls a passer-by can make: a new table provisions
 * a database at Upstash, and a join takes the seat. Everything else needs a
 * sealed handle. Limits are keyed by client address.
 *
 * With the regular database configured the counters are shared across
 * serverless instances, which is the only way this actually holds. Without it,
 * or while it is not answering, each process counts for itself: a throttle
 * that is down must not stop a game.
 */
export type LimitKind = "create" | "join";

const LIMITS: Record<LimitKind, { tokens: number; windowMs: number }> = {
  create: { tokens: 12, windowMs: 10 * 60_000 },
  // A phone that ran flat scans again, and a household shares one address.
  join: { tokens: 40, windowMs: 10 * 60_000 },
};

/** MAHJONG_RATE_LIMIT scales both; the browser tests open every table from one address. */
function allowance(kind: LimitKind): number {
  const scale = Number(process.env.MAHJONG_RATE_LIMIT ?? "1");
  return LIMITS[kind].tokens * (Number.isFinite(scale) && scale > 0 ? scale : 1);
}

const counts = new Map<string, { count: number; until: number }>();

function countHere(key: string, windowMs: number, now: number): number {
  const entry = counts.get(key);
  const live = entry && entry.until > now ? entry : { count: 0, until: now + windowMs };
  live.count += 1;
  counts.set(key, live);
  return live.count;
}

/** Count and set the expiry together, so a counter can never be left without one. */
const COUNT_SCRIPT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return n
`.trim();

/** Best-effort client address; proxies put the real one first. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

/** Throws a 429 when the caller has spent their allowance. */
export async function enforceLimit(kind: LimitKind, request: Request): Promise<void> {
  const key = `mahjong:limit:${kind}:${clientKey(request)}`;
  const { windowMs } = LIMITS[kind];
  const creds = regularCreds();
  let count: number | null = null;
  if (creds) {
    count = await command(creds, ["EVAL", COUNT_SCRIPT, 1, key, windowMs], 3_000).then(Number, () => null);
  }
  count ??= countHere(key, windowMs, Date.now());
  if (count > allowance(kind)) {
    throw new RoomError("Too many attempts from this network. Wait a few minutes and try again.", 429);
  }
}
