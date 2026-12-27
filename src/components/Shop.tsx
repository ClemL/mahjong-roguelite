"use client";

import { CHARMS } from "@/game/charms";
import { type RunView, shopIsOpen } from "@/game/run";
import { UPGRADES, type UpgradeId, priceOf } from "@/game/upgrades";

/**
 * The shop between rounds, and before the first: what it has put out, what each does and costs, and
 * the chips there are to spend. The same on both screens, and either may buy.
 */
export function Shop({ run, busy, onBuy }: { run: RunView; busy: boolean; onBuy: (id: UpgradeId) => void }) {
  if (!shopIsOpen(run) || run.offers.length === 0) return null;
  return (
    <section className="shop" aria-labelledby="shop-title">
      <div className="shop__head">
        <h3 id="shop-title" className="shop__title">
          Shop
        </h3>
        <span className="shop__purse" role="status">
          <strong>{run.purse}</strong> chips to spend
        </span>
      </div>
      <ul className="shop__offers">
        {run.offers.map((id) => {
          const { name, chinese, detail, rarity } = UPGRADES[id];
          const price = priceOf(id, run.perks.discount);
          const owned = run.upgrades.includes(id);
          const short = price - run.purse;
          return (
            <li key={id} className={`shop__offer shop__offer--${rarity}${owned ? " shop__offer--owned" : ""}`}>
              <span className="shop__text">
                <span className="shop__name">
                  {name} <span className="shop__zh">{chinese}</span>
                  {rarity === "common" ? null : <span className="shop__rarity">{rarity === "rare" ? "Rare" : "Legendary"}</span>}
                </span>
                <span className="shop__detail">{detail}</span>
              </span>
              {owned ? (
                <span className="shop__bought">✓ Bought</span>
              ) : (
                <button
                  type="button"
                  className="btn shop__buy"
                  disabled={busy || short > 0}
                  aria-label={`Buy ${name} for ${price} chips${short > 0 ? `, ${short} more than you have` : ""}`}
                  onClick={() => onBuy(id)}
                >
                  {short > 0 ? `${price} · ${short} short` : `Buy · ${price}`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="shop__note">
        {run.status === "opening"
          ? "What you do not spend is kept for the next shop. Upgrades last for the whole run, and every round opens on 100 chips each."
          : "You keep the chips you finish a cleared round with. Upgrades last for the rest of the run, and the next round still opens on 100 chips each."}
      </p>
    </section>
  );
}

/** The perk the run was started with, and what it has bought so far. */
export function UpgradeList({ run, compact = false }: { run: RunView; compact?: boolean }) {
  if (run.upgrades.length === 0 && !run.charm) return null;
  return (
    <ul className={compact ? "upgrades upgrades--compact" : "upgrades"} aria-label="Your perk and upgrades">
      {run.charm ? (
        <li className="upgrade upgrade--charm">
          <span className="upgrade__zh" aria-hidden>
            {CHARMS[run.charm].chinese}
          </span>
          <span className="upgrade__text">
            <span className="upgrade__name">{CHARMS[run.charm].name}</span>{" "}
            <span className="upgrade__detail">Perk · {CHARMS[run.charm].detail}</span>
          </span>
        </li>
      ) : null}
      {run.upgrades.map((id) => {
        const { name, chinese, detail } = UPGRADES[id];
        return (
          <li key={id} className="upgrade">
            <span className="upgrade__zh" aria-hidden>
              {chinese}
            </span>
            <span className="upgrade__text">
              <span className="upgrade__name">{name}</span> <span className="upgrade__detail">{detail}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
