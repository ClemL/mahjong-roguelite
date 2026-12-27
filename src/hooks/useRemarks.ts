"use client";

import { useEffect, useRef, useState } from "react";
import { type Remark, chatter, handRemark, roundRemark } from "@/game/banter";
import type { RoomView } from "@/game/room";

/** Long enough to read twice over, for however much is said. */
export const remarkMs = (text: string): number => 2600 + text.length * 55;

/**
 * What an opponent has just said, for as long as it stays up. Nothing waits for
 * it: a newer remark takes its place, and play goes on underneath.
 *
 * `settled` adds what is said over a finished hand or round, for a screen that
 * does not print it with the result.
 */
export function useRemarks(view: RoomView, { on, settled }: { on: boolean; settled: boolean }): Remark | null {
  const [remark, setRemark] = useState<Remark | null>(null);
  const previous = useRef<RoomView | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = view;
    // A screen that has just opened missed whatever was said.
    if (!before || !on) return;
    const over = settled && before.phase !== view.phase ? (handRemark(view) ?? roundRemark(view)) : null;
    const said = over ?? chatter(before, view);
    if (said) setRemark(said);
  }, [view, on, settled]);

  useEffect(() => {
    if (!remark) return;
    const timer = window.setTimeout(() => setRemark(null), remarkMs(remark.text));
    return () => window.clearTimeout(timer);
  }, [remark]);

  return on ? remark : null;
}
