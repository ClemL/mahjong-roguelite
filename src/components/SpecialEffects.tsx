"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { RoomView } from "@/game/room";
import type { Seat } from "@/game/tiles";
import { Emblem } from "./Emblem";
import { type Effect, type Place, effectsBetween } from "./effects";
import { POSITION_ROTATION, type TableLayout } from "./tableLayout";
import { TileFace } from "./TileView";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** How long one is on screen. Play goes on under it. */
export const EFFECT_MS = 2600;
/** Between one and the next, where a move brings several. */
const STEP_MS = 350;
/** At most this many at once; the oldest gives way. */
const MAX_SHOWN = 3;

/** What has just happened, newest last, each for its moment. A screen that has just opened shows none it missed. */
export function useEffects(view: RoomView, nameOf: (seat: Seat) => string): Effect[] {
  const [shown, setShown] = useState<Effect[]>([]);
  const before = useRef<RoomView | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    const fresh = last && last !== view ? effectsBetween(last, view, nameOf) : [];
    if (fresh.length === 0) return;
    const keys = new Set(fresh.map((e) => e.key));
    setShown((current) => [...current.filter((e) => !keys.has(e.key)), ...fresh].slice(-MAX_SHOWN));
    timers.current.push(
      window.setTimeout(() => setShown((current) => current.filter((e) => !keys.has(e.key))), EFFECT_MS + (fresh.length - 1) * STEP_MS),
    );
    // Names are read as they are when it happens; a rename is not news.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  return shown;
}

/** The names of what happened, each with its picture. */
export function EffectBadges({ effects, className = "", style }: { effects: readonly Effect[]; className?: string; style?: CSSProperties }) {
  if (effects.length === 0) return null;
  return (
    <div className={`effects ${className}`} role="status" style={style}>
      {effects.map((e) => (
        <span key={e.key} className="effect" style={{ "--ms": `${EFFECT_MS}ms` } as Vars}>
          <Emblem id={e.emblem} />
          <span className="effect__text">
            <strong>{e.title}</strong>
            <span>{e.detail}</span>
          </span>
        </span>
      ))}
    </div>
  );
}

/** The tiles that changed places, crossing the felt between the racks and the wall. */
export function EffectFlights({ effects, layout, position }: { effects: readonly Effect[]; layout: TableLayout; position: (seat: Seat) => number }) {
  const at = (place: Place) => {
    const { cx, cy } = place === "wall" ? layout.console : layout.racks[position(place)];
    return { cx, cy, turn: place === "wall" ? 0 : POSITION_ROTATION[position(place)] };
  };
  return (
    <div className="flights" aria-hidden style={{ "--tile-md": `${layout.tile}px` } as Vars}>
      {effects.flatMap((e) =>
        e.flights.map((flight, i) => {
          const from = at(flight.from);
          const to = at(flight.to);
          return (
            <span
              key={`${e.key}:${i}`}
              className="flight"
              style={
                {
                  left: from.cx,
                  top: from.cy,
                  "--dx": `${to.cx - from.cx}px`,
                  "--dy": `${to.cy - from.cy}px`,
                  "--turn-from": `${from.turn}deg`,
                  "--turn-to": `${to.turn}deg`,
                  animationDelay: `${i * STEP_MS}ms`,
                } as Vars
              }
            >
              {flight.tiles.map((code, k) =>
                code === "back" ? <span key={k} className="tile tile--back deal__tile" /> : <TileFace key={k} code={code} size="md" />,
              )}
            </span>
          );
        }),
      )}
    </div>
  );
}
