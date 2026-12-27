"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { type Earned, achievement } from "@/game/achievements";
import { perkText } from "@/game/perks";
import type { RoomView } from "@/game/room";
import { pane } from "@/hooks/oneScreen";

/** How long a toast stays up. */
export const TOAST_MS = 4500;
/** At most this many at once; an older one gives way. */
const MAX_SHOWN = 3;

type Shown = { key: string; earned: Earned };

/**
 * Small pop-ups for achievements as they are earned, read off the room view:
 * the newest entries in its list since this screen last looked. A screen that
 * has just opened, or come back, shows none of the ones it missed — they are
 * in the round's summary. `children` go under them in the same stack.
 */
export function AchievementToasts({ view, children }: { view: RoomView; children?: ReactNode }) {
  const [shown, setShown] = useState<Shown[]>([]);
  const seen = useRef<{ run: string; count: number } | null>(null);
  const list = view.achievements;
  const run = view.run?.id ?? "";
  const on = view.settings.achievements !== false;

  useEffect(() => {
    // Switched off, the list is empty; back on, what was earned meanwhile is not news.
    if (!on) {
      seen.current = null;
      return;
    }
    const before = seen.current;
    seen.current = { run, count: list.length };
    if (before === null) return;
    // A new run's list starts again from nothing.
    const from = before.run === run ? before.count : 0;
    const fresh = list.map((earned, i) => ({ key: `${run}:${i}`, earned })).slice(from);
    if (fresh.length > 0) setShown((current) => [...current, ...fresh].slice(-MAX_SHOWN));
  }, [list, run, on]);

  // The table is on the same screen, showing the same things.
  if (pane() === "hand") return null;
  return (
    <div className="toasts" aria-live="polite">
      {shown.map(({ key, earned }) => (
        <Toast
          key={key}
          earned={earned}
          onDone={() => setShown((current) => current.filter((s) => s.key !== key))}
        />
      ))}
      {children}
    </div>
  );
}

function Toast({ earned, onDone }: { earned: Earned; onDone: () => void }) {
  const a = achievement(earned.id);
  // The latest onDone, so a re-render does not restart the clock.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = window.setTimeout(() => done.current(), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="toast">
      <span className="toast__icon" aria-hidden>
        {a.icon}
      </span>
      <span className="toast__text">
        <span className="toast__kicker">{earned.first ? "New achievement" : "Achievement"}</span>
        <span className="toast__title">{a.title}</span>
        <span className="toast__detail">{a.detail}</span>
        {earned.first ? <span className="toast__unlocks">From your next run: {perkText(a.unlocks)}</span> : null}
      </span>
    </div>
  );
}
