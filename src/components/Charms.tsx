"use client";

import { useState } from "react";
import { CHARMS, type CharmId } from "@/game/charms";
import type { RunView } from "@/game/run";
import { Emblem } from "./Emblem";

const gemWord = (n: number) => `${n} ${n === 1 ? "gem" : "gems"}`;

/** Gems in hand, small. The shape says what it is, and it is spelled out for anybody who cannot see it. */
export function Gems({ run, className = "" }: { run: RunView | null; className?: string }) {
  if (!run) return null;
  return (
    <span className={`gems ${className}`} title={`${gemWord(run.gems)}: each one turns an opponent’s win away`}>
      <span aria-hidden>◆ {run.gems}</span>
      <span className="sr-only">{gemWord(run.gems)}</span>
    </span>
  );
}

/**
 * The three perks a run may start with, before round 1. Once one is chosen
 * and there is a shop as well, they fold away to give it their place, and can
 * be brought back: nothing is settled until the deal.
 */
export function CharmPick({ run, busy, onChoose }: { run: RunView; busy: boolean; onChoose: (id: CharmId) => void }) {
  const [again, setAgain] = useState(false);
  if (run.charms.length === 0) return null;
  if (run.charm && run.offers.length > 0 && !again) {
    return (
      <p className="charm-kept">
        <span>
          Your perk: <strong>{CHARMS[run.charm].name}</strong> <span className="shop__zh">{CHARMS[run.charm].chinese}</span>
        </span>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAgain(true)}>
          Change perk
        </button>
      </p>
    );
  }
  return (
    <section className="shop charms" aria-labelledby="charms-title">
      <div className="shop__head">
        <h3 id="charms-title" className="shop__title">
          Choose a perk
        </h3>
        <span className="shop__purse" role="status">
          {run.charm ? `${CHARMS[run.charm].name}, for the whole run` : "One of three, for the whole run"}
        </span>
      </div>
      <ul className="charms__offers">
        {run.charms.map((id) => {
          const { name, chinese, detail } = CHARMS[id];
          const mine = run.charm === id;
          return (
            <li key={id}>
              <button
                type="button"
                className={mine ? "charm charm--mine" : "charm"}
                aria-pressed={mine}
                disabled={busy}
                onClick={() => {
                  setAgain(false);
                  onChoose(id);
                }}
              >
                <span className="charm__name">
                  {mine ? "✓ " : ""}
                  {mine ? <Emblem id={id} /> : null}
                  {name} <span className="shop__zh">{chinese}</span>
                </span>
                <span className="shop__detail">{detail}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
