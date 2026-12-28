import "server-only";

import { createHmac } from "node:crypto";
import { regularCreds } from "./redis";

/** The day turns over at midnight here, as the changelog's times are given here. */
const ZONE = "America/New_York";

/** The date of the daily run, as 2026-12-28. */
export function today(now: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * The seed of a day's run. It is worked out rather than stored, so every table
 * gets the same one, and keyed with something of the deployment's own, or
 * anybody could work out the deals from the date. That key must not be the one
 * minted for each build: a deploy at noon would change the day's run.
 */
export function dailySeed(day: string): number {
  const key = process.env.TABLE_SECRET?.trim() || regularCreds()?.token || "mahjong-roguelite";
  return createHmac("sha256", key).update(`daily run ${day}`).digest().readUInt32LE(0);
}
