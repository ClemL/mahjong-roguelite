"use client";

import { ACHIEVEMENTS, type AchievementId, type Past } from "@/game/achievements";
import { type Perks, perkText } from "@/game/perks";
import { rarityOdds } from "@/game/upgrades";

/**
 * Every achievement there is: how each is earned, or `notes` on when it was,
 * and what it unlocks for good.
 */
export function AchievementBoard({ past, notes }: { past: Past; notes?: ReadonlyMap<AchievementId, string> }) {
  const earned = new Set(past.earned);
  return (
    <ul className="feats">
      {ACHIEVEMENTS.map(({ id, icon, title, detail, unlocks, goal }) => {
        const got = earned.has(id) || !!notes?.has(id);
        const progress = goal && !got ? ` · ${Math.min(past[goal.count], goal.of)} of ${goal.of}` : "";
        return (
          <li key={id} className={got ? "feat feat--got" : "feat"}>
            <span className="feat__icon" aria-hidden>
              {icon}
            </span>
            <span className="feat__text">
              <span className="feat__title">
                {title}
                {got ? <span aria-hidden> ✓</span> : null}
              </span>
              <span className="feat__detail">{notes?.get(id) ?? `${detail}${progress}`}</span>
              <span className="feat__unlocks">{perkText(unlocks)}</span>
            </span>
            <span className="sr-only">{got ? ", earned" : ", not yet"}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** What a player's achievements come to, added up. Nothing at all until there is something. */
export function PerkList({ perks, title }: { perks: Perks; title: string }) {
  const { rare, legendary } = rarityOdds(perks.luck);
  const lines = [
    perks.chips ? `${perks.chips} chips in your purse for the first shop` : null,
    perks.offers ? `${perks.offers} more upgrade in every shop` : null,
    perks.discount ? `${perks.discount}% off in the shop` : null,
    perks.luck ? `Shop odds: ${rare}% rare, ${legendary}% legendary` : null,
  ].filter((line) => line !== null);
  if (lines.length === 0) return null;
  return (
    <div className="perks">
      <h3 className="perks__title">{title}</h3>
      <ul className="perks__list">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
