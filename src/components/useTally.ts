"use client";

import { useEffect, useState } from "react";
import type { ScoreResult } from "@/game/scoring";
import { paysAt } from "./Emblem";
import { prefersStillness } from "./TableEffects";

/**
 * What to show for a hand's faan while it is counted, a line at a time: each
 * lands when `paysAt` says and the total goes up with it, to the final figure
 * once the last is in. A device that keeps still is given that straight away.
 */
export function useTally({ patterns, scoredFaan }: ScoreResult): { faan: number; done: boolean } {
  const lines = patterns.length;
  const [counted, setCounted] = useState(() => (prefersStillness() ? lines : 0));
  useEffect(() => {
    if (prefersStillness()) return setCounted(lines);
    setCounted(0);
    const timers = Array.from({ length: lines }, (_, row) => window.setTimeout(() => setCounted(row + 1), paysAt(row)));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [lines]);
  const done = counted >= lines;
  return { faan: done ? scoredFaan : patterns.slice(0, counted).reduce((n, p) => n + p.faan, 0), done };
}
