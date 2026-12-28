"use client";

import { useId } from "react";
import type { DailyBest, RunView } from "@/game/run";
import { BOSS_RULES } from "@/game/bosses";
import { TIERS, tierTerms } from "@/game/tiers";
import { dailyText } from "./runText";

export const DAILY_ABOUT = "One run a day, the same deals and perks for everybody, without what your achievements unlock.";

/** How the player has done at today's, once they have tried it. */
export function DailyRecord({ best }: { best: DailyBest | null }) {
  return best ? <strong>Today: {dailyText(best)}.</strong> : null;
}

/**
 * How hard the run is to be, for a player who has won one: until then there
 * is only the one way to play it, and nothing here to say. What a tier asks is
 * spelled out under the buttons, those of the easier ones it keeps included.
 */
export function TierPick({ run, busy, onChoose }: { run: RunView; busy: boolean; onChoose: (tier: number) => void }) {
  const id = useId();
  if (!run.tierOpen) return null;
  const terms = tierTerms(run.tier);
  return (
    <section className="tiers" aria-labelledby={id}>
      <h3 className="tiers__title" id={id}>
        How hard
      </h3>
      <div className="tiers__choice" role="group" aria-labelledby={id}>
        {TIERS.map(({ name, chinese }, tier) => {
          const shut = tier > run.tierOpen!;
          return (
            <button
              key={name}
              type="button"
              className={tier === run.tier ? "tiers__btn tiers__btn--on" : "tiers__btn"}
              aria-pressed={tier === run.tier}
              disabled={busy || shut}
              title={shut ? `Win a run at ${TIERS[tier - 1].name} to open it` : undefined}
              onClick={() => onChoose(tier)}
            >
              {tier === run.tier ? "✓ " : shut ? "🔒 " : ""}
              {name} <span className="shop__zh">{chinese}</span>
            </button>
          );
        })}
      </div>
      <p className="tiers__terms">{terms.length > 0 ? `${terms.join(". ")}.` : `${TIERS[0].detail}.`}</p>
    </section>
  );
}

/** The rule the boss bends, in the round there is one and in the shop before it. */
export function BossNote({ run }: { run: RunView | null }) {
  if (!run?.boss || run.status === "lost" || run.status === "abandoned") return null;
  const { name, chinese, detail } = BOSS_RULES[run.boss];
  return (
    <p className="boss-note">
      <strong>
        {run.status === "cleared" ? "Next, the boss" : "Boss rule"} · {name} <span className="shop__zh">{chinese}</span>
      </strong>{" "}
      {detail}.
    </p>
  );
}
