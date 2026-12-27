"use client";

import { useRef } from "react";
import type { RunView } from "@/game/run";

/**
 * When the shop opened, by this screen's own clock. Worked out from the first
 * view that shows it open and then kept: a view goes stale the longer nothing
 * changes, and the summary it is drawn on can be put away and brought back.
 */
export function useParlorClock(run: RunView | null): number | null {
  const opened = useRef<{ shop: string; at: number } | null>(null);
  if (!run?.parlor) return null;
  const shop = `${run.id}:${run.round}:${run.status}`;
  if (opened.current?.shop !== shop) opened.current = { shop, at: Date.now() - run.parlor.openFor };
  return opened.current.at;
}
