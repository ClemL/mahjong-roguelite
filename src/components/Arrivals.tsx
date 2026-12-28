"use client";

import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { BOSS_RULES } from "@/game/bosses";
import { FORM_LABELS, OPPONENTS } from "@/game/opponents";
import type { RoomView } from "@/game/room";
import { type Arrival, arrivalMs, arrivalsOf } from "./arrivals";
import { Portrait } from "./Portrait";
import { prefersStillness } from "./TableEffects";

/**
 * Whoever has changed since they last sat down, over the building of the wall:
 * the lights go down and the old picture gives way to the new one, and in the
 * last round the boss comes in with their rule. One at a time, once, and gone
 * by the time there is anything to do.
 *
 * A device that keeps still is spared it. Nothing is lost there: the rule is
 * beside the objectives and the change is on the name plate.
 */
export function useArrivals(view: RoomView, live: boolean): { arrival: Arrival | null; key: string; skip: () => void } {
  const all = useMemo(() => arrivalsOf(view.run), [view.run]);
  const [at, setAt] = useState({ round: 0, step: 0 });
  const step = at.round === view.gameId ? at.step : 0;
  const arrival = live && !view.paused && !prefersStillness() ? (all[step] ?? null) : null;
  const ms = arrival ? arrivalMs(arrival) : 0;
  useEffect(() => {
    if (ms === 0) return;
    const timer = window.setTimeout(() => setAt({ round: view.gameId, step: step + 1 }), ms);
    return () => window.clearTimeout(timer);
  }, [ms, step, view.gameId]);
  return { arrival, key: `${view.gameId}:${step}`, skip: () => setAt({ round: view.gameId, step: Infinity }) };
}

export function ArrivalScene({ arrival, view }: { arrival: Arrival; view: RoomView }) {
  const { sign, form, was, boss } = arrival;
  const { name, chinese, title } = OPPONENTS[sign];
  const rule = boss && view.run?.boss ? BOSS_RULES[view.run.boss] : null;
  return (
    <div className={boss ? "arrival arrival--boss" : "arrival"} data-form={form} role="status" style={{ "--ms": `${arrivalMs(arrival)}ms` } as CSSProperties}>
      <span className="arrival__rays" aria-hidden />
      <span className="arrival__stage">
        {boss ? null : <Portrait sign={sign} form={was} size="bust" className="arrival__was" />}
        <Portrait sign={sign} form={form} size="bust" className="arrival__now" />
        {boss ? null : <span className="arrival__flash" aria-hidden />}
      </span>
      <span className="arrival__words">
        <span className="arrival__seal" aria-hidden>
          {chinese}
        </span>
        <strong className="arrival__name">{name}</strong>
        <span className="arrival__title">{boss ? `${title}, the boss` : FORM_LABELS[form]}</span>
        {rule ? (
          <span className="arrival__rule">
            <strong>
              {rule.name} {rule.chinese}
            </strong>
            {rule.detail}
          </span>
        ) : null}
      </span>
    </div>
  );
}
